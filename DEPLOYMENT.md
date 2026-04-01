# Deployment Guide - autonova.work

## Server Information
- **Domain:** autonova.work
- **IP:** 82.165.120.77
- **Repository:** git@github.com:aazanabili/autonova-nextjs.git

---

## Initial Server Setup

### 1. Configure DNS
Add these A records to your DNS provider:

```
Type: A    Name: @     Value: 82.165.120.77    TTL: 3600
Type: A    Name: www   Value: 82.165.120.77    TTL: 3600
```

### 2. SSH to Server and Clone Repository

```bash
ssh user@82.165.120.77

mkdir -p /opt/autonova
cd /opt/autonova

git clone git@github.com:aazanabili/autonova-nextjs.git .
git config credential.helper store

chmod +x deploy.sh
```

### 3. Initial Deployment

```bash
docker compose up -d
```

Test: http://autonova.work

---

## Managing the Application

### Start
```bash
cd /opt/autonova
docker compose up -d
```

### Stop
```bash
cd /opt/autonova
docker compose down
```

### Restart
```bash
cd /opt/autonova
docker compose restart
```

### View Logs
```bash
docker compose logs -f
```

### Check Status
```bash
docker compose ps
```

---

## Deployment Workflow

### Local Development
```bash
npm run dev
npm run build
git add .
git commit -m "Your changes"
git push origin main
```

### Deploy to Server
```bash
ssh user@82.165.120.77 'cd /opt/autonova && ./deploy.sh'
```

---

## SSL/HTTPS Setup (Recommended)

```bash
apt update
apt install certbot python3-certbot-nginx

docker compose down
certbot certonly --standalone -d autonova.work -d www.autonova.work
docker compose up -d

certbot renew --dry-run
```

---

## Monitoring

```bash
docker stats autonova-autonova-1
df -h
free -m
```

---

## Quick Reference

| Task | Command |
|------|---------|
| Start | `docker compose up -d` |
| Stop | `docker compose down` |
| Restart | `docker compose restart` |
| Logs | `docker compose logs -f` |
| Status | `docker compose ps` |
| Deploy | `./deploy.sh` |
