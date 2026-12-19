#!/usr/bin/env bash
# Ubuntu VM ilk kurulum. Çalıştır: sudo bash deploy/setup-vm.sh
set -euo pipefail

apt-get update
apt-get install -y nginx git curl ufw fail2ban ca-certificates build-essential python3

# Docker
curl -fsSL https://get.docker.com | sh
usermod -aG docker "${SUDO_USER:-$USER}"

# Node 24 + pm2
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt-get install -y nodejs
npm i -g pm2

# Firewall: sadece SSH (22) + HTTP (80); başka port açılmaz
ufw allow OpenSSH
ufw allow 80/tcp
ufw --force enable

# fail2ban: SSH brute-force koruması (varsayılan sshd jail'i etkinleşir)
systemctl enable --now fail2ban

echo "Bitti. Sonraki adımlar:"
echo "1) Yeniden SSH ile bağlan (docker grubu için)"
echo "2) git clone <repo> && cd <repo> && cp .env.example .env && nano .env"
echo "3) docker build -t grader-python ./sandbox && mkdir -p data"
echo "4) npm ci && npm run build && npm run seed && pm2 start npm --name app -- start && pm2 save && pm2 startup"
echo "5) cp deploy/nginx.conf /etc/nginx/sites-available/ders-asistani && ln -s /etc/nginx/sites-available/ders-asistani /etc/nginx/sites-enabled/ && rm -f /etc/nginx/sites-enabled/default && nginx -t && systemctl reload nginx"
echo "Bonus: SSH key ekleyip /etc/ssh/sshd_config içinde PasswordAuthentication no yap."
