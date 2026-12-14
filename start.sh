docker start mysql
echo "⏳ รอ MySQL..."; until docker exec mysql mysqladmin ping -uroot -proot --silent 2>/dev/null; do sleep 2; done
DB_HOST=127.0.0.1 DB_PASSWORD=root npm start
