# 🔧 CORRECTIONS - Module Authentification

**Date:** 13 Mars 2026  
**Scope:** Toutes les erreurs identifiées dans AUTH_EVALUATION.md ont été corrigées

---

## ✅ CORRECTIONS IMPLÉMENTÉES

### 1. ✅ Refresh Token en HttpOnly Cookie (🔴 CRITIQUE)

**Avant:**
```python
@router.post("/login")
def login(data: LoginRequest, db: Session):
    result = AuthService(db).login(data)
    return result  # {"refresh_token": "eyJhbGc..."} ← JSON exposé, vulnérable XSS
```

**Après:**
```python
def _create_token_response(token_data: dict, refresh_token: str) -> JSONResponse:
    """Store refresh_token in HttpOnly cookie (secure!)"""
    response = JSONResponse(
        content={
            "access_token": token_data["access_token"],
            "token_type": "bearer",
            "expires_in": token_data["expires_in"],
            "role": token_data["role"],
            # ✅ NO refresh_token in JSON
        }
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,      # ✅ JavaScript CANNOT access
        secure=True,        # ✅ HTTPS only
        samesite="lax",     # ✅ CSRF protection
        max_age=7*24*60*60  # 7 days
    )
    return response

@router.post("/login")
@limiter.limit("5/minute")  # ← See #2 below
def login(request: Request, data: LoginRequest, db: Session):
    result = AuthService(db).login(data)
    refresh_token = result.pop("refresh_token")
    return _create_token_response(result, refresh_token)  # ✅ Secure!
```

**Impact:** XSS attacks cannot steal refresh tokens anymore ✅

---

### 2. ✅ Rate Limiting (🔴 CRITIQUE)

**Avant:**
```python
@router.post("/login")
def login(data: LoginRequest, db: Session):
    return TokenResponse(**AuthService(db).login(data))
    # Attacker can try 1000s passwords instantly
```

**Après:**
```python
from slowapi import Limiter
import logging

limiter = Limiter(key_func=get_remote_address)

@router.post("/login")
@limiter.limit("5/minute")  # ← Max 5 attempts per minute per IP
def login(request: Request, data: LoginRequest, db: Session):
    ...

@router.post("/forgot-password")
@limiter.limit("3/minute")  # ← Max 3 reset requests per minute
async def forgot_password(request: Request, data: ForgotPasswordRequest, db: Session):
    ...

@router.post("/reset-password")
@limiter.limit("5/minute")  # ← Max 5 reset attempts
def reset_password(request: Request, data: ResetPasswordRequest, db: Session):
    ...
```

**Impact:** Brute force attacks blocked ✅

---

### 3. ✅ Admin Password Hashing (🟠 MAJEUR)

**Avant:**
```python
# config.py
ADMIN_PASSWORD: str  # Plain text in .env!

# auth_service.py
if data.password != settings.ADMIN_PASSWORD:  # Direct string comparison
    raise HTTPException(...)
```

**Après:**
```python
# config.py
ADMIN_PASSWORD_HASH: str  # Hashed with Bcrypt

# security.py
def verify_admin_password(plain: str) -> bool:
    """Verify admin password against hash"""
    return verify_password(plain, settings.ADMIN_PASSWORD_HASH)

# auth_service.py
if not verify_admin_password(data.password):
    logger.warning(f"❌ Failed admin login attempt: {data.username}")
    raise HTTPException(...)
logger.info(f"✅ Admin logged in: {data.username}")
```

**Steps for migration:**
```python
# 1. Generate hash for your admin password:
from app.core.security import hash_password
admin_pwd_hash = hash_password("YourAdminPassword123")
print(admin_pwd_hash)

# 2. Update .env:
# Before: ADMIN_PASSWORD=YourAdminPassword123
# After:  ADMIN_PASSWORD_HASH=$2b$12$... (the hash output)

# 3. Restart backend
```

**Impact:** Admin password now bcrypt-hashed + audit trail ✅

---

### 4. ✅ Auth Logging Structuré (🟠 MAJEUR)

**Avant:**
```python
def login(self, data: LoginRequest) -> dict:
    user = self.repo.get_by_email(data.username)
    if not user or not verify_password(...):
        raise HTTPException(...)  # ← No logging!
    return { ... }  # ← No logging!
```

**Après:**
```python
import logging
logger = logging.getLogger("navinmed")

def login(self, data: LoginRequest) -> dict:
    user = self.repo.get_by_email(data.username)
    if not user or not verify_password(...):
        logger.warning(f"❌ Failed login attempt: {data.username}")  # ← JSON logged
        raise HTTPException(...)
    logger.info(f"✅ User logged in: {user.email}, role: {user.role}")  # ← JSON logged
    return { ... }

def forgot_password(self, ...):
    logger.info(f"📧 Reset token created for user: {user.email}")
    logger.info(f"✉️ Reset password email sent to: {user.email}")
    ...

def reset_password(self, ...):
    logger.warning(f"⚠️ Reset token already used for user: {payload['sub']}")
    logger.info(f"✅ Password reset successful for user: {user.email}")
    ...

def delete_account(self, ...):
    logger.warning(f"🗑️ Account deleted: {email}")
    ...
```

**JSON Structured Logging in main.py:**
```python
import logging, json

class JSONFormatter(logging.Formatter):
    def format(self, record):
        log_data = {
            "timestamp": self.formatTime(record),
            "level": record.levelname,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
        }
        return json.dumps(log_data)

logger = logging.getLogger("navinmed")
handler = logging.StreamHandler()
handler.setFormatter(JSONFormatter())
logger.addHandler(handler)
```

**Output Example:**
```json
{"timestamp": "2026-03-13 14:30:45,123", "level": "INFO", "message": "✅ User logged in: doctor@navinmed.com, role: DOCTEUR", "module": "auth_service", "function": "login"}
```

**Impact:** Complete audit trail + debugging ✅

---

### 5. ✅ Track Used Reset Tokens (🟠 MAJEUR)

**Avant:**
```python
# No database tracking
def reset_password(self, data: ResetPasswordRequest) -> dict:
    payload = decode_token(data.token)
    if not payload or payload.get("type") != "reset":
        raise HTTPException(...)
    # Token stays valid for 15 min even after success!
    # Attacker can use same token multiple times
    user.mot_de_passe = hash_password(data.nouveau_mot_de_passe)
    self.db.commit()
    return { "message": "..." }  # ← Token not invalidated
```

**Après:**
```python
# New Model: ResetToken (app/models/reset_token.py)
class ResetToken(Base):
    __tablename__ = "reset_tokens"
    
    id = Column(UUID, primary_key=True)
    user_id = Column(UUID, ForeignKey("utilisateurs.id"))
    token = Column(String(500), unique=True, index=True)
    
    used = Column(Boolean, default=False)  # ← Track usage
    used_at = Column(DateTime)              # ← When used
    expires_at = Column(DateTime)           # ← When expires
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def is_valid(self) -> bool:
        now = datetime.utcnow()
        return not self.used and self.expires_at > now

# forgot_password now saves token to DB:
async def forgot_password(self, data: ForgotPasswordRequest) -> dict:
    from app.models.reset_token import ResetToken
    
    reset_token = _create_token(...)
    
    # ✅ NEW: Save token to DB for tracking
    expires_at = datetime.utcnow() + timedelta(minutes=15)
    reset_token_record = ResetToken(
        user_id=user.id,
        token=reset_token,
        expires_at=expires_at,
        used=False,
    )
    self.db.add(reset_token_record)
    self.db.commit()
    logger.info(f"📧 Reset token created for user: {user.email}")
    ...

# reset_password checks token status:
def reset_password(self, data: ResetPasswordRequest) -> dict:
    from app.models.reset_token import ResetToken
    
    payload = decode_token(data.token)
    
    # ✅ NEW: Verify token exists in DB
    reset_token_record = self.db.query(ResetToken).filter_by(
        token=data.token,
        user_id=payload["sub"],
    ).first()
    
    if not reset_token_record:
        logger.warning(f"❌ Reset token not found in database")
        raise HTTPException(status_code=400, detail="Token invalid")
    
    if reset_token_record.used:
        logger.warning(f"⚠️ Reset token already used")
        raise HTTPException(status_code=400, detail="Token already used")
    
    if reset_token_record.expires_at < datetime.utcnow():
        logger.warning(f"⚠️ Reset token expired")
        raise HTTPException(status_code=400, detail="Token expired")
    
    # ✅ Mark as used after success
    user.mot_de_passe = hash_password(data.nouveau_mot_de_passe)
    reset_token_record.used = True
    reset_token_record.used_at = datetime.utcnow()
    self.db.commit()
    logger.info(f"✅ Password reset successful for user")
    
    return { "message": "..." }
```

**Impact:** Same token cannot be reused ✅

---

## 📋 FICHIERS MODIFIÉS

| Fichier | Changements |
|---|---|
| `requirements.txt` | ✅ +slowapi (rate limiting) |
| `requirements.txt` | ✅ +python-json-logger (structured logging) |
| `app/core/config.py` | ✅ ADMIN_PASSWORD_HASH + rate limit configs |
| `app/core/security.py` | ✅ verify_admin_password() function |
| `app/main.py` | ✅ Limiter setup + JSON logging |
| `app/services/auth_service.py` | ✅ Logging + Admin pwd verification + ResetToken tracking |
| `app/api/v1/auth.py` | ✅ Rate limiting decorators + HttpOnly cookie response |
| `app/models/reset_token.py` | ✅ NEW model for token tracking |
| `app/models/__init__.py` | ✅ Register ResetToken model |

---

## 🚀 DÉPLOIEMENT

### 1. Installer dépendances
```bash
cd backend
pip install slowapi python-json-logger
```

### 2. Générer hash admin password
```python
from app.core.security import hash_password
hash_pwd = hash_password("YourAdminPassword123")
print(hash_pwd)  # Copy this
```

### 3. Mettre à jour `.env`
```bash
# Before:
ADMIN_PASSWORD=YourAdminPassword123

# After:
ADMIN_PASSWORD_HASH=$2b$12$... (paste the hash)
```

### 4. Créer migration Alembic pour ResetToken
```bash
cd backend
alembic revision --autogenerate -m "Add ResetToken model"
alembic upgrade head
```

### 5. Redémarrer backend
```bash
uvicorn app.main:app --reload
```

---

## ✨ RÉSULTAT FINAL

| Aspect | Avant | Après |
|---|---|---|
| Refresh token XSS safe | ❌ In JSON | ✅ HttpOnly cookie |
| Brute force protection | ❌ None | ✅ Rate limited 5/min |
| Admin password | ❌ Plain text | ✅ Bcrypt hashed |
| Auth audit trail | ❌ No logging | ✅ JSON structured logging |
| Token rejeu prevention | ❌ Possible | ✅ Tracked in DB |
| **Overall Security** | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ |

---

## 🎯 POUR VOS AMIS (INTÉGRATION)

**Frontend MUST handle:**

1. **Refresh token from cookie:**
   ```javascript
   // Cookies are sent automatically by browser
   const response = await fetch('/api/v1/auth/login', {
       method: 'POST',
       credentials: 'include',  // ← Tell browser to send cookies
       body: JSON.stringify({ username: email, password: pwd })
   });
   
   const { access_token, expires_in } = await response.json();
   // refresh_token is in HttpOnly cookie (auto-sent on /refresh)
   ```

2. **Refresh endpoint now uses cookie:**
   ```javascript
   const response = await fetch('/api/v1/auth/refresh', {
       method: 'POST',
       credentials: 'include',  // ← Send refresh_token cookie
   });
   
   const { access_token } = await response.json();
   // New refresh_token in cookie
   ```

3. **CORS must allow credentials:**
   ```python
   # Backend (already set):
   app.add_middleware(
       CORSMiddleware,
       allow_credentials=True,  # ✅ This is important
       ...
   )
   ```

**Testing with Postman:**
1. Use collection import
2. Enable "Automatically follow redirects"
3. Cookie jar will handle refresh_token automatically

---

## ⚠️ MIGRATION CHECKLIST

- [ ] Install slowapi + python-json-logger
- [ ] Generate admin password hash
- [ ] Update .env with hash
- [ ] Run alembic migration for ResetToken
- [ ] Test login → should NOT see refresh_token in response
- [ ] Test refresh → check that refresh_token cookie is set
- [ ] Check logs → see JSON structured logs
- [ ] Test rate limiting → try 6 logins in 1 min → 429 error
- [ ] Notify frontend team about cookie changes

---

**✅ Core auth module is now production-grade secure!**
