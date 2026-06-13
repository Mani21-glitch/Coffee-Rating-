from sqlalchemy import create_engine, Column, Integer, String
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

DATABASE_URL = "sqlite:///./coffee_rating.db"

engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

class Coffee(Base):
    __tablename__ = "coffees"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(String, nullable=False)
    category = Column(String, nullable=False)
    votes = Column(Integer, default=0, nullable=False)
    image_url = Column(String, nullable=False)

def init_db():
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        if db.query(Coffee).count() == 0:
            seed_coffees = [
                Coffee(
                    name="Espresso",
                    description="A concentrated, bold shot of espresso with a rich golden crema. Pure and intense.",
                    category="Hot",
                    votes=12,
                    image_url="/static/images/espresso.png"
                ),
                Coffee(
                    name="Cappuccino",
                    description="Equal parts espresso, warm steamed milk, and thick, velvety microfoam. A classic Italian treat.",
                    category="Hot",
                    votes=28,
                    image_url="/static/images/cappuccino.png"
                ),
                Coffee(
                    name="Caffè Latte",
                    description="Rich espresso combined with steamed milk and topped with a delicate layer of foam. Smooth and creamy.",
                    category="Hot",
                    votes=34,
                    image_url="/static/images/latte.png"
                ),
                Coffee(
                    name="Flat White",
                    description="Double shot of ristretto espresso with velvety steamed microfoam poured gently over. Bold yet silky.",
                    category="Hot",
                    votes=22,
                    image_url="/static/images/flat_white.png"
                ),
                Coffee(
                    name="Cold Brew",
                    description="Slow-steeped in cold water for 12+ hours, creating a naturally sweet, low-acidity refreshing coffee.",
                    category="Cold",
                    votes=19,
                    image_url="/static/images/cold_brew.png"
                ),
                Coffee(
                    name="Affogato",
                    description="A scoop of rich vanilla bean gelato 'drowned' in a hot, freshly pulled shot of espresso.",
                    category="Specialty",
                    votes=15,
                    image_url="/static/images/affogato.png"
                )
            ]
            db.add_all(seed_coffees)
            db.commit()
    finally:
        db.close()
