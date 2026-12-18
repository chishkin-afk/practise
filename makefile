.PHONY: help dev-init dev-node up dev-front prod-node down down-all logs status ps db-upgrade db-backup db-restore security-tests
.DEFAULT_GOAL := help
DOCKER_COMPOSE := docker compose
PROFILES := ./scripts/compose-profiles.sh
APP_PROFILES := frontend,cloudpub,node,db-postgres,db-mysql
COMPOSE_PROD := $(DOCKER_COMPOSE) -f docker-compose.yml -f docker-compose.prod.yml

help:
	@echo "make dev-init     — создать .env, сохранив существующий"
	@echo "make dev-node     — запустить приложение с логами"
	@echo "make up           — запустить в фоне"
	@echo "make prod-node    — собрать и запустить production"
	@echo "make down         — остановить, сохранив базу"
	@echo "make logs / ps    — логи / состояние"
	@echo "make db-upgrade / db-backup / db-restore file=backup.sql"
	@echo "make security-tests — аудит зависимостей"

dev-init:
	@./scripts/dev-init.sh

dev-node:
	COMPOSE_PROFILES=$$($(PROFILES) node) $(DOCKER_COMPOSE) up --build

up:
	COMPOSE_PROFILES=$$($(PROFILES) node) $(DOCKER_COMPOSE) up --build -d

dev-front:
	COMPOSE_PROFILES=frontend,cloudpub $(DOCKER_COMPOSE) up --build

prod-node:
	COMPOSE_PROFILES=$$($(PROFILES) node) $(COMPOSE_PROD) up --build -d

down:
	COMPOSE_PROFILES=$(APP_PROFILES) $(DOCKER_COMPOSE) down

down-all:
	COMPOSE_PROFILES=$(APP_PROFILES) $(COMPOSE_PROD) down

logs:
	$(DOCKER_COMPOSE) logs -f

status ps:
	$(DOCKER_COMPOSE) ps

security-tests:
	@./scripts/security-tests.sh

db-upgrade:
	@DB_TYPE_VALUE=$$(grep -E '^DB_TYPE=' .env 2>/dev/null | tail -n1 | cut -d= -f2 | tr -d "\"'"); \
	if [ "$$DB_TYPE_VALUE" = "mysql" ]; then \
	  for f in infrastructure/database/upgrades/*.mysql.sql; do \
	    echo "▶ $$f"; \
	    COMPOSE_PROFILES=db-mysql $(DOCKER_COMPOSE) exec -T database-mysql sh -lc 'exec mysql -u"$$MYSQL_USER" -p"$$MYSQL_PASSWORD" "$$MYSQL_DATABASE"' < $$f || exit 1; \
	  done; \
	else \
	  for f in infrastructure/database/upgrades/*.postgres.sql; do \
	    echo "▶ $$f"; \
	    COMPOSE_PROFILES=db-postgres $(DOCKER_COMPOSE) exec -T database-postgres sh -lc 'exec psql -v ON_ERROR_STOP=1 -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"' < $$f || exit 1; \
	  done; \
	fi
	@echo "✓ Database upgraded"

db-backup:
	@DB_TYPE_VALUE=$$(sed -n 's/^DB_TYPE=//p' .env | tail -n1 | tr -d "\"'"); \
	if [ "$$DB_TYPE_VALUE" = "mysql" ]; then \
	  $(DOCKER_COMPOSE) exec -T database-mysql sh -c 'exec mysqldump -u"$$MYSQL_USER" -p"$$MYSQL_PASSWORD" "$$MYSQL_DATABASE"' > backup_$(shell date +%Y%m%d_%H%M%S).sql; \
	else \
	  $(DOCKER_COMPOSE) exec -T database-postgres sh -c 'exec pg_dump -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"' > backup_$(shell date +%Y%m%d_%H%M%S).sql; \
	fi

db-restore:
	@test -n "$(file)" && test -f "$(file)" || { echo 'Укажите file=backup.sql'; exit 1; }
	@DB_TYPE_VALUE=$$(sed -n 's/^DB_TYPE=//p' .env | tail -n1 | tr -d "\"'"); \
	if [ "$$DB_TYPE_VALUE" = "mysql" ]; then \
	  $(DOCKER_COMPOSE) exec -T database-mysql sh -c 'exec mysql -u"$$MYSQL_USER" -p"$$MYSQL_PASSWORD" "$$MYSQL_DATABASE"' < "$(file)"; \
	else \
	  $(DOCKER_COMPOSE) exec -T database-postgres sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"' < "$(file)"; \
	fi
