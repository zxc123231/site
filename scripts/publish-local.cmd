@echo off
rem Бесплатная публикация локального сайта через localhost.run.
rem Требуется запущенный npm run dev на порту 3000.
rem Ключ генерируется один раз: ssh-keygen -t ed25519 -f "%USERPROFILE%\.ssh\localhost_run" -N ""
ssh -T -i "%USERPROFILE%\.ssh\localhost_run" -o IdentitiesOnly=yes -R 80:localhost:3000 -o StrictHostKeyChecking=no -o UserKnownHostsFile=NUL -o ServerAliveInterval=30 nokey@localhost.run
