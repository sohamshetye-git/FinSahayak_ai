import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "FinSahayak API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    
    DATABASE_URL: str = "sqlite:///./finsahayak.db"
    
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    
    SARVAM_API_KEY: str = ""
    SARVAM_ENABLED: bool = True
    
    JWT_SECRET: str = "supersecret_finsahayak_jwt_key_hackathon_demo_2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24
    
    UPLOAD_DIR: str = os.path.join(os.getcwd(), "uploads")
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000", "*"]
    
    DEMO_MODE: bool = False

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
