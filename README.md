# Prompt Studio frontend

A React + Vite frontend for the FastAPI project in the parent folder. It organizes prompts by project and supports restoring inactive projects and prompts.

## Run it

1. Install Node.js 18+.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env` (optional) and set `VITE_API_URL` to your FastAPI base URL. Default: `http://localhost:8000`.
4. Start the backend, then run `npm run dev`.

## API client and endpoints

Requests use the shared Axios client in `src/api.js`. Configure its base URL with `VITE_API_URL`; the default is `http://localhost:8000`.

- Authentication: `POST /user/register-user`, `POST /user/login-user`
- Projects: `GET /project/all-projects`, `GET /project/get-project/{id}`, `POST /project/add-project`, `PUT /project/update-project/{id}`, `DELETE /project/delete-project/{id}`, `POST /project/restore-project/{id}`
- Prompts: `GET /prompt/all-prompts`, `GET /prompt/get-prompt/{id}`, `GET /prompt/get-latest-prompt`, `POST /prompt/upload-prompt`, `PUT /prompt/update-prompt/{id}`, `DELETE /prompt/delete-prompt/{id}`, `POST /prompt/restore-prompt/{id}`

Prompt creation requires an active `project_id`. Inactive projects and prompts are shown in the UI with restore actions. Restoring a project also reactivates all its prompts according to the current backend behavior. The UI login remains connected to the user endpoints; as currently implemented by the backend, it does not imply that prompt data is authenticated or user-scoped.

## CORS

For local development, add CORS middleware to `main.py` if the frontend and API use different origins:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

No backend source files or environment secrets are included in this frontend package.
