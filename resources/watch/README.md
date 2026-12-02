# Nonstop dohľad nad servermi

Server zapnete v appke: **Servery → upraviť server → „Sledovať nonstop“**.

## Ako to funguje

| Vrstva | Čo robí | Kedy beží |
| --- | --- | --- |
| Pravidlá (existujúce) | prahy CPU/RAM/disk, spadnuté služby, offline, DB, Redis | pri každom reporte agenta + každú minútu |
| Odchýlky od normálu | porovná server s jeho vlastným posledným dňom (medián + MAD). Zachytí skok CPU, RAM, loadu, siete, ktorý nie je pre tento server bežný. Predpovedá aj plnenie disku („zaplní sa o 2 dni“) | pri každom reporte + každých 15 s vo `watch:run` |
| AI model (voliteľný) | krátke vysvetlenie incidentu (čo sa asi deje, čo skontrolovať). **Nerozhoduje** o alerte, len ho dopĺňa | po otvorení alertu, vo vlastnej fronte `llm` |

Pravidlá a odchýlky bežia u vás. Na vysvetlenie sa posiela externému AI modelu (OpenAI-kompatibilné alebo Anthropic-kompatibilné API) len text alertu alebo logu, posledné merania a názvy procesov daného servera. Bez AI modelu všetko ostatné funguje rovnako.

Vysvetlenie sa zobrazí na stránke servera v „Recent problems“. Notifikácia o alerte príde hneď, bez čakania na model.

## 1. AI model (voliteľné)

Model sa pripája cez `.env`. `AI_PROVIDER=openai` je akékoľvek OpenAI-kompatibilné Chat Completions API (OpenAI, OpenRouter, vLLM, LiteLLM…), `AI_PROVIDER=anthropic` je Anthropic-kompatibilné Messages API. Prázdne `AI_BASE_URL` použije oficiálny endpoint poskytovateľa.

Anthropic:

```dotenv
AI_ENABLED=true
AI_PROVIDER=anthropic
AI_API_KEY=sk-ant-...
AI_MODEL=claude-sonnet-5-5
AI_ANTHROPIC_EFFORT=low
AI_LANGUAGE=Slovak
```

OpenAI-kompatibilné (napr. OpenRouter; pre vlastný vLLM dajte `AI_BASE_URL=http://host:8000/v1`):

```dotenv
AI_ENABLED=true
AI_PROVIDER=openai
AI_BASE_URL=https://openrouter.ai/api/v1
AI_API_KEY=sk-or-...
AI_MODEL=anthropic/claude-sonnet-5-5
AI_LANGUAGE=Slovak
```

Priamo OpenAI chce pri novších modeloch `AI_OPENAI_TOKEN_PARAMETER=max_completion_tokens` a prázdne `AI_TEMPERATURE`.

| Premenná | Predvolené | Význam |
| --- | --- | --- |
| `AI_TIMEOUT` | 120 | sekundy čakania na jednu odpoveď |
| `AI_MAX_TOKENS` | 4096 | najdlhšia odpoveď (modely, ktoré premýšľajú, do nej rátajú aj premýšľanie) |
| `AI_TEMPERATURE` | prázdne | prázdne = predvolené modelu (novšie modely iné hodnoty odmietnu) |
| `AI_EXPLAIN_LOGS` | true | vysvetliť aj každý nový error/critical log sledovaného servera |
| `AI_QUEUE` | `llm` | fronta, na ktorej bežia vysvetlenia |

Skúška z appky:

```bash
php artisan ai:test
php artisan ai:test --ask="Čo je load average?"
```

## 2. Watcher a fronta pre model (systemd)

`/etc/systemd/system/rackatlas-watch.service`:

```ini
[Unit]
Description=RackAtlas watcher (nonstop dohľad)
After=network.target

[Service]
User=www-data
WorkingDirectory=/var/www/rackatlas
ExecStart=/usr/bin/php artisan watch:run
Restart=always
RestartSec=3
Nice=5

[Install]
WantedBy=multi-user.target
```

`/etc/systemd/system/rackatlas-llm-queue.service` (jeden worker, aby sa vysvetlenia radili za sebou):

```ini
[Unit]
Description=RackAtlas queue worker pre AI model
After=network.target

[Service]
User=www-data
WorkingDirectory=/var/www/rackatlas
ExecStart=/usr/bin/php artisan queue:work --queue=llm --sleep=3 --tries=1 --timeout=300 --max-time=3600
Restart=always
RestartSec=3
Nice=10

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now rackatlas-watch rackatlas-llm-queue
```

Existujúci worker (`queue:work` bez `--queue`) spracúva len frontu `default`, takže na `llm` nesiaha. Po nasadení novej verzie reštartujte oba procesy: `sudo systemctl restart rackatlas-watch rackatlas-llm-queue`.

Watcher sa po zaplnení pamäte (`WATCH_MEMORY_LIMIT_MB`, predvolene 256) sám ukončí a systemd ho spustí čistý. Ak by spadol úplne, každú minútu stále beží `servers:evaluate-alerts` (scheduler), ktorý tiež vyhodnocuje sledované servery.

## 3. Kontrola, že to žije

```bash
php artisan watch:run --once        # jedno kolo, vypíše počet sledovaných serverov
systemctl status rackatlas-watch
journalctl -u rackatlas-watch -f
php artisan tinker --execute 'echo Cache::get("watch:heartbeat");'   # čas posledného kola
```

## Ladenie citlivosti (`.env`)

| Premenná | Predvolené | Význam |
| --- | --- | --- |
| `WATCH_Z_LIMIT` | 5 | čím vyššie, tým menej odchýlok |
| `WATCH_BASELINE_HOURS` | 24 | z koľkých hodín sa učí „normál“ |
| `WATCH_BASELINE_MIN_SAMPLES` | 120 | server sa najprv ~2 hodiny učí, potom sa začne posudzovať |
| `WATCH_DISK_DAYS` | 3 | upozorniť, ak sa disk zaplní do toľkých dní |
| `WATCH_INTERVAL` | 15 | sekundy medzi kolami watchera |

Odchýlka sa hlási len ak ju potvrdia 3 vzorky po sebe a zmena je aj v absolútnom čísle výrazná (napr. CPU aspoň o 20 bodov), takže bežné kolísanie alerty nespúšťa.
