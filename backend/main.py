from fastapi import FastAPI

app = FastAPI(title="Community Matrimony API")


@app.get("/")
def root():
    return {"message": "Community Matrimony Backend Running 🚀"}