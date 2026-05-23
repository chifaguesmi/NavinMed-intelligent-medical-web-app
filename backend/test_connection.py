from app.core.database import engine
from dotenv import load_dotenv
import os

try :
    with engine.connect() as connection:
        print ("✅ Database connected successfully!")
except Exception as e:
    print (f"❌ Database connection failed!: {e}")


load_dotenv()
print("DATABASE_URL:", os.getenv("DATABASE_URL"))