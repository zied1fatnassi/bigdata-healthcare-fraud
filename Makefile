SHELL := /bin/bash
.DEFAULT_GOAL := help
DC := docker compose -f docker/docker-compose.yml

help:
	@printf '  \033[36m%-16s\033[0m %s\n' "check"        "Verify docker / RAM / ports / datasets before anything"
	@printf '  \033[36m%-16s\033[0m %s\n' "up"           "Start the Hadoop + Hive cluster and wait until healthy"
	@printf '  \033[36m%-16s\033[0m %s\n' "ps"           "Container status"
	@printf '  \033[36m%-16s\033[0m %s\n' "down"         "Stop (keeps data)"
	@printf '  \033[36m%-16s\033[0m %s\n' "reset"        "Stop and DELETE all HDFS + metastore volumes"
	@printf '  \033[36m%-16s\033[0m %s\n' "ingest"       "Upload raw CSVs to HDFS with 128 MB blocks"
	@printf '  \033[36m%-16s\033[0m %s\n' "ingest-small" "Upload with 16 MB blocks (shows block splitting)"
	@printf '  \033[36m%-16s\033[0m %s\n' "hdfs-demo"    "Upload and inspect HDFS blocks / fsck / report"
	@printf '  \033[36m%-16s\033[0m %s\n' "sql"          "Bronze -> Silver -> Gold + KPIs in Hive"
	@printf '  \033[36m%-16s\033[0m %s\n' "export"       "Gold -> data/gold/*.csv for Power BI"
	@printf '  \033[36m%-16s\033[0m %s\n' "ml"           "Train the 3 ML models"
	@printf '  \033[36m%-16s\033[0m %s\n' "fault"        "Live replication / fault-tolerance demo"
	@printf '  \033[36m%-16s\033[0m %s\n' "venv"         "Create the Python environment"

check:
	@./scripts/00_check_prereqs.sh

up:
	$(DC) up -d
	@for i in $$(seq 1 60); do \
	  ok=1; \
	  for c in namenode datanode1 datanode2 resourcemanager nodemanager historyserver hive-metastore-postgresql hive-metastore hiveserver2; do \
	    st=$$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' $$c 2>/dev/null || true); \
	    if [ "$$st" != "healthy" ] && [ "$$st" != "running" ]; then ok=0; break; fi; \
	  done; \
	  if [ "$$ok" -eq 1 ]; then break; fi; \
	  sleep 3; \
	done
	@echo "NameNode UI  http://localhost:9870"
	@echo "YARN UI      http://localhost:8088"
	@echo "Timeline UI  http://localhost:19888"
	@echo "Hive         jdbc:hive2://localhost:10000"

ps:
	$(DC) ps

down:
	$(DC) down

reset:
	$(DC) down -v

ingest:
	@./scripts/10_ingest_hdfs.sh 128m

ingest-small:
	@./scripts/10_ingest_hdfs.sh 16m

hdfs-demo:
	@./scripts/10_ingest_hdfs.sh 128m

sql:
	@./scripts/20_run_sql.sh

export:
	@./scripts/30_export_gold.sh

ml:
	@./scripts/40_run_ml.sh

fault:
	@./scripts/99_demo_fault_tolerance.sh

venv:
	python3 -m venv .venv && ./.venv/bin/pip install -r requirements.txt

.PHONY: help check up ps down reset ingest ingest-small hdfs-demo sql export ml fault venv
