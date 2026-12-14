-- Creates the app and test databases and grants the app user access.
-- Run once as the MySQL root user: mysql -u root -p < db-init.sql
CREATE DATABASE IF NOT EXISTS iict_classroom CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS iict_classroom_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'iict'@'%' IDENTIFIED BY 'iict_pass';
GRANT ALL PRIVILEGES ON iict_classroom.* TO 'iict'@'%';
GRANT ALL PRIVILEGES ON iict_classroom_test.* TO 'iict'@'%';
FLUSH PRIVILEGES;
