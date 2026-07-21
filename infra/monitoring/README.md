# Monitoring & Observability

## Application Insights (Azure)
Add `applicationinsights` to `backend/requirements.txt` and configure at boot:

```python
from applicationinsights.exceptions import enable
enable(os.environ["APPINSIGHTS_INSTRUMENTATIONKEY"])
```

Frontend: add `@microsoft/applicationinsights-web` and initialize once in `App.js`.

Track: page views, route transitions, unhandled JS errors, XHR (`REACT_APP_APPINSIGHTS_KEY`).

## Prometheus
Backend exposes metrics under `/api/metrics` when `starlette-exporter` is installed. Sample metrics:

- `dictly_ai_requests_total{skill_key,success}`
- `dictly_ai_latency_ms{skill_key}` (histogram)
- `dictly_rag_queries_total{grounded}`
- `dictly_rag_chunks_retrieved` (histogram)
- `dictly_credits_consumed_total{skill_key}`
- `dictly_document_uploads_total{mime_type}`
- `dictly_active_users`
- `dictly_subscription_revenue_inr` (gauge)
- `dictly_export_generated_total{format}`
- `http_requests_total`, `http_request_duration_seconds`

## Grafana Dashboards
- **API performance** — p50/p95/p99 latency, error rate, RPS by endpoint.
- **AI usage** — invocations by skill, credit consumption, avg latency, failure rate.
- **RAG usage** — queries per case, chunks retrieved distribution, grounded ratio.
- **Subscription revenue** — MRR, ARR, plan distribution, churn.
- **System health** — pod restarts, memory/CPU per deployment, HPA scaling events.
- **User activity** — DAU/MAU, new registrations, exports.

## Alerts
- Error rate > 2% for 5m
- p95 latency > 2s for 10m
- AI failure rate > 5%
- Mongo replica lag > 30s
- Disk usage > 80% on uploads PVC
- MRR drop > 5% w/w
