from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from typing import List
import os

from db import SessionLocal, Coffee, init_db

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure static directory exists
    os.makedirs("static", exist_ok=True)
    os.makedirs("static/images", exist_ok=True)
    # Initialize SQLite database and seed it
    init_db()
    yield

app = FastAPI(
    title="Coffee Rating & Voting System",
    description="Backend API for managing coffee rating and vote submissions.",
    version="1.0.0",
    lifespan=lifespan
)

# Dependency to get db session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Pydantic schemas for request/response validation
class CoffeeBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Name of the coffee item")
    description: str = Field(..., min_length=1, max_length=500, description="Brief description of flavor notes and ingredients")
    category: str = Field(..., min_length=1, max_length=50, description="Category of coffee (e.g. Hot, Cold, Specialty)")
    image_url: str = Field(..., min_length=1, max_length=200, description="URL path to the coffee image or illustration")

class CoffeeCreate(CoffeeBase):
    pass

class CoffeeResponse(CoffeeBase):
    id: int
    votes: int

    class Config:
        from_attributes = True

# API Endpoints
@app.get("/api/coffees", response_model=List[CoffeeResponse])
def get_coffees(db: Session = Depends(get_db)):
    """Retrieve all coffee items sorted by vote count descending (ties broken by name alphabetically)."""
    return db.query(Coffee).order_by(Coffee.votes.desc(), Coffee.name.asc()).all()

@app.post("/api/coffees/{id}/vote", response_model=CoffeeResponse)
def vote_coffee(id: int, db: Session = Depends(get_db)):
    """Increment the vote count of a coffee item by 1."""
    coffee = db.query(Coffee).filter(Coffee.id == id).first()
    if not coffee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Coffee with ID {id} not found."
        )
    coffee.votes += 1
    db.commit()
    db.refresh(coffee)
    return coffee

@app.post("/api/coffees", response_model=CoffeeResponse, status_code=status.HTTP_201_CREATED)
def create_coffee(coffee_in: CoffeeCreate, db: Session = Depends(get_db)):
    """Add a new coffee item to the rating dashboard."""
    # Enforce name uniqueness case-insensitively
    existing = db.query(Coffee).filter(Coffee.name.ilike(coffee_in.name)).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A coffee item named '{coffee_in.name}' already exists."
        )
    
    db_coffee = Coffee(
        name=coffee_in.name,
        description=coffee_in.description,
        category=coffee_in.category,
        image_url=coffee_in.image_url,
        votes=0
    )
    db.add(db_coffee)
    db.commit()
    db.refresh(db_coffee)
    return db_coffee

# Serve main application index
@app.get("/")
def read_root():
    """Returns the main index.html file."""
    index_path = "static/index.html"
    if not os.path.exists(index_path):
        # Create a placeholder if not present yet so app doesn't crash on startup
        os.makedirs("static", exist_ok=True)
        with open(index_path, "w") as f:
            f.write("<h1>Loading Coffee Rating App...</h1>")
    return FileResponse(index_path)

# Serve general static assets under /static
app.mount("/static", StaticFiles(directory="static"), name="static")
