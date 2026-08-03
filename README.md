# Here are your Instructions
# backend to start
source .venv/bin/activate
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# frontend to start
yarn start