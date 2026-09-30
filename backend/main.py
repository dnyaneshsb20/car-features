import sys
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Ensure backend directory and brand_intelligence_module are on sys.path
_CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if _CURRENT_DIR not in sys.path:
    sys.path.insert(0, _CURRENT_DIR)

_MODULE_DIR = os.path.join(_CURRENT_DIR, "brand_intelligence_module")
if _MODULE_DIR not in sys.path:
    sys.path.insert(0, _MODULE_DIR)

from brand_intelligence_module.brand_intelligence_main_router import router as brand_intelligence_router

app = FastAPI(
    title="Brand Intelligence Platform API",
    description="Main enterprise entrypoint orchestrating Brand Intelligence and modular micro-services",
    version="2.0.0"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://car-features.vercel.app",
        "https://tml-az-dev-pvops-psai-fe-app.azurewebsites.net",
        "*"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=86400,
)

# Include Brand Intelligence Router directly without prefix for 100% backward compatibility
app.include_router(brand_intelligence_router)

@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "brand_intelligence_platform"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
