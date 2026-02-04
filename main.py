from fastapi import FastAPI, Request, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import openai
import httpx
import os

app = FastAPI()

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")

# Serve index.html at root
@app.get("/")
async def read_root():
    from fastapi.responses import FileResponse
    return FileResponse("index.html")

class ChatRequest(BaseModel):
    message: str
    level: str
    lm_studio_url: str
    model_id: str

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        # Construct System Prompt based on Level
        system_prompt = f"You are a helpful and immersive German Tutor. The user is at level {request.level}. Your goal is to speak natural, human-like German suitable for this level. Correct mistakes gently but clearly. Keep responses concise and conversational."
        
        if request.level in ["A1", "A2"]:
            system_prompt += " Use simple vocabulary and short sentences. Speak slowly and clearly (simulated by simple text)."
        elif request.level in ["B1", "B2"]:
            system_prompt += " Use more varied vocabulary but avoid overly complex grammar."

        # LM Studio uses /api/v1/chat endpoint with different format
        # Build the URL - remove /v1 if present and add /api/v1/chat
        base_url = request.lm_studio_url.rstrip('/')
        if base_url.endswith('/v1'):
            base_url = base_url[:-3]
        
        chat_url = f"{base_url}/api/v1/chat"
        
        print(f"Sending to LM Studio: {chat_url}")  # DEBUG
        print(f"Model: {request.model_id}")  # DEBUG

        # LM Studio format
        payload = {
            "model": request.model_id,
            "system_prompt": system_prompt,
            "input": request.message
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(chat_url, json=payload, timeout=30.0)
            print(f"LM Studio response status: {response.status_code}")  # DEBUG
            response.raise_for_status()
            data = response.json()
            print(f"LM Studio response data: {data}")  # DEBUG
            
            # LM Studio returns different formats, try to extract response
            ai_response = None
            
            if isinstance(data, dict):
                # Try common response keys
                response_data = data.get('response') or data.get('output') or data.get('content')
                
                # If response is an array, take the first element
                if isinstance(response_data, list) and len(response_data) > 0:
                    ai_response = response_data[0]
                    # If it's still a dict, try to extract 'content' or 'text'
                    if isinstance(ai_response, dict):
                        ai_response = ai_response.get('content') or ai_response.get('text') or ai_response.get('message') or str(ai_response)
                elif isinstance(response_data, str):
                    ai_response = response_data
                else:
                    ai_response = str(data)
            elif isinstance(data, str):
                ai_response = data
            else:
                ai_response = str(data)
            
            return {"response": ai_response}

    except httpx.HTTPStatusError as e:
        print(f"HTTP Error: {e.response.status_code} - {e.response.text}")  # DEBUG
        raise HTTPException(status_code=500, detail=f"LM Studio error: {e.response.text}")
    except Exception as e:
        print(f"Error: {str(e)}")  # DEBUG
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/models")
async def get_models(url: str):
    try:
        # Direct HTTP request to LM Studio
        # LM Studio uses /v1/models endpoint
        models_url = f"{url}/models" if not url.endswith('/models') else url
        
        async with httpx.AsyncClient() as client:
            response = await client.get(models_url, timeout=10.0)
            response.raise_for_status()
            data = response.json()
            
            # Return the data as-is if it has the right structure
            if "data" in data and isinstance(data["data"], list):
                return data
            # Otherwise, try to wrap it
            elif isinstance(data, list):
                return {"data": data}
            else:
                # Fallback: return empty list
                return {"data": []}
                
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
