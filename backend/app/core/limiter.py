"""
app/core/limiter.py
-------------------
Rate limiting configuration separated to avoid circular imports.
"""

from slowapi import Limiter
from slowapi.util import get_remote_address

# Global limiter instance
limiter = Limiter(key_func=get_remote_address)
