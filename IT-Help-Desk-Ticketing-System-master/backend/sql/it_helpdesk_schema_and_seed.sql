-- IT Help Desk: FULL setup = tables + sample data + login accounts (MySQL 8)
-- WARNING: drops and recreates it_helpdesk_db. Everything you added since (tickets, new
-- employees) is erased and replaced by the sample data below. Run it only to reset.

DROP DATABASE IF EXISTS it_helpdesk_db;
CREATE DATABASE it_helpdesk_db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE it_helpdesk_db;

CREATE TABLE departments (
  dept_id    INT AUTO_INCREMENT PRIMARY KEY,
  dept_name  VARCHAR(100) NOT NULL,
  location   VARCHAR(100)
);

CREATE TABLE users (
  user_id    INT AUTO_INCREMENT PRIMARY KEY,
  full_name  VARCHAR(120) NOT NULL,
  email      VARCHAR(150) NOT NULL UNIQUE,
  dept_id    INT,
  FOREIGN KEY (dept_id) REFERENCES departments(dept_id)
);

CREATE TABLE agents (
  agent_id       INT AUTO_INCREMENT PRIMARY KEY,
  agent_name     VARCHAR(120) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  support_tier   VARCHAR(10) NOT NULL,
  specialization VARCHAR(100)
);

CREATE TABLE categories (
  category_id   INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL,
  description   VARCHAR(255)
);

CREATE TABLE sla_policies (
  category_id INT NOT NULL,
  priority    VARCHAR(10) NOT NULL,
  sla_hours   DECIMAL(6,1) NOT NULL,
  PRIMARY KEY (category_id, priority),
  FOREIGN KEY (category_id) REFERENCES categories(category_id)
);

CREATE TABLE assets (
  asset_id         INT AUTO_INCREMENT PRIMARY KEY,
  asset_tag        VARCHAR(30) NOT NULL UNIQUE,
  asset_type       VARCHAR(50) NOT NULL,
  model            VARCHAR(100),
  assigned_user_id INT NULL,
  FOREIGN KEY (assigned_user_id) REFERENCES users(user_id)
);

CREATE TABLE tickets (
  ticket_id    INT AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(255) NOT NULL,
  description  TEXT,
  priority     VARCHAR(10) NOT NULL DEFAULT 'Medium',
  status       VARCHAR(20) NOT NULL DEFAULT 'Open',
  created_at   DATETIME NOT NULL,
  resolved_at  DATETIME NULL,
  requester_id INT NOT NULL,
  agent_id     INT NULL,
  category_id  INT NULL,
  asset_id     INT NULL,
  FOREIGN KEY (requester_id) REFERENCES users(user_id),
  FOREIGN KEY (agent_id)     REFERENCES agents(agent_id),
  FOREIGN KEY (category_id)  REFERENCES categories(category_id),
  FOREIGN KEY (asset_id)     REFERENCES assets(asset_id),
  INDEX idx_status (status),
  INDEX idx_priority (priority)
);

CREATE TABLE ticket_comments (
  comment_id   INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id    INT NOT NULL,
  author_type  VARCHAR(10) NOT NULL,   -- 'User' or 'Agent'
  author_id    INT NOT NULL,
  comment_text TEXT NOT NULL,
  created_at   DATETIME NOT NULL,
  FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id) ON DELETE CASCADE
);

-- Login accounts used by the website (the backend reads this table).
CREATE TABLE auth_accounts (
  account_id    INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(10)  NOT NULL,   -- 'admin', 'agent' or 'employee'
  user_id       INT NULL,
  agent_id      INT NULL,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME NULL
);

-- ---------------------------------------------------------------- sample data
INSERT INTO departments (dept_id, dept_name, location) VALUES
  (1, 'Finance',     'Delhi HQ - Floor 2'),
  (2, 'Human Resources', 'Delhi HQ - Floor 1'),
  (3, 'Sales',       'Gurugram Office'),
  (4, 'Engineering', 'Noida Tech Park'),
  (5, 'Operations',  'Delhi HQ - Floor 3');

INSERT INTO users (user_id, full_name, email, dept_id) VALUES
  (1,  'Aarav Mehta',    'aarav.mehta@company.com',    1),
  (2,  'Priya Sharma',   'priya.sharma@company.com',   2),
  (3,  'Rohan Verma',    'rohan.verma@company.com',    3),
  (4,  'Ananya Iyer',    'ananya.iyer@company.com',    4),
  (5,  'Kabir Singh',    'kabir.singh@company.com',    4),
  (6,  'Neha Kapoor',    'neha.kapoor@company.com',    5),
  (7,  'Vikram Rao',     'vikram.rao@company.com',     3),
  (8,  'Sneha Joshi',    'sneha.joshi@company.com',    1),
  (9,  'Arjun Nair',     'arjun.nair@company.com',     4),
  (10, 'Meera Gupta',    'meera.gupta@company.com',    2),
  (11, 'Dev Malhotra',   'dev.malhotra@company.com',   5),
  (12, 'Ishita Bose',    'ishita.bose@company.com',    3);

INSERT INTO agents (agent_id, agent_name, email, support_tier, specialization) VALUES
  (1, 'Tanvi Desai',   'tanvi.desai@helpdesk.com',   'L1', 'Accounts & Access'),
  (2, 'Rahul Khanna',  'rahul.khanna@helpdesk.com',  'L1', 'Desktop Support'),
  (3, 'Sana Qureshi',  'sana.qureshi@helpdesk.com',  'L2', 'Hardware & Devices'),
  (4, 'Manish Pillai', 'manish.pillai@helpdesk.com', 'L2', 'Network & VPN'),
  (5, 'Dr. Leela Menon','leela.menon@helpdesk.com',  'L3', 'Security & Infrastructure');

INSERT INTO categories (category_id, category_name, description) VALUES
  (1, 'Hardware',             'Laptops, monitors, printers and peripherals'),
  (2, 'Software',             'Application installs, crashes and licensing'),
  (3, 'Network & VPN',        'Wi-Fi, LAN and remote access issues'),
  (4, 'Access & Accounts',    'Passwords, permissions and onboarding'),
  (5, 'Email & Collaboration','Mail, calendar and chat tools'),
  (6, 'Security',             'Phishing, malware and suspicious activity');

INSERT INTO sla_policies (category_id, priority, sla_hours) VALUES
  (1,'Critical',4),(1,'High',12),(1,'Medium',48),(1,'Low',96),
  (2,'Critical',4),(2,'High',10),(2,'Medium',36),(2,'Low',72),
  (3,'Critical',2),(3,'High',6), (3,'Medium',24),(3,'Low',72),
  (4,'Critical',2),(4,'High',8), (4,'Medium',24),(4,'Low',48),
  (5,'Critical',4),(5,'High',8), (5,'Medium',24),(5,'Low',72),
  (6,'Critical',1),(6,'High',4), (6,'Medium',24),(6,'Low',72);

INSERT INTO assets (asset_id, asset_tag, asset_type, model, assigned_user_id) VALUES
  (1,  'LT-1001', 'Laptop',  'Dell Latitude 5440',     1),
  (2,  'LT-1002', 'Laptop',  'Lenovo ThinkPad T14',    2),
  (3,  'LT-1003', 'Laptop',  'HP EliteBook 840',       3),
  (4,  'LT-1004', 'Laptop',  'MacBook Pro 14',         4),
  (5,  'LT-1005', 'Laptop',  'Dell Latitude 5440',     5),
  (6,  'DT-2001', 'Desktop', 'HP ProDesk 400',         6),
  (7,  'LT-1007', 'Laptop',  'Lenovo ThinkPad T14',    7),
  (8,  'LT-1008', 'Laptop',  'HP EliteBook 840',       8),
  (9,  'LT-1009', 'Laptop',  'MacBook Pro 16',         9),
  (10, 'DT-2002', 'Desktop', 'Dell OptiPlex 7010',     10),
  (11, 'PR-3001', 'Printer', 'HP LaserJet Pro M404',   11),
  (12, 'LT-1012', 'Laptop',  'Dell Latitude 5440',     12),
  (13, 'MN-4001', 'Monitor', 'Dell U2723QE (spare)',   NULL);

-- Tickets: timestamps are relative to NOW() so the dashboard always has live SLA data.
INSERT INTO tickets (title, description, priority, status, created_at, resolved_at, requester_id, agent_id, category_id, asset_id) VALUES
 ('Laptop will not power on',            'Black screen, no charging light since this morning.',      'Critical','Open',        DATE_SUB(NOW(), INTERVAL 30 HOUR), NULL, 1, 3, 1, 1),
 ('VPN disconnects every few minutes',   'Drops during video calls, have to reconnect each time.',   'High',    'In Progress', DATE_SUB(NOW(), INTERVAL 20 HOUR), NULL, 4, 4, 3, 4),
 ('Outlook crashes when opening calendar','Crash on launch of calendar view.',                       'Medium',  'Open',        DATE_SUB(NOW(), INTERVAL 5 HOUR),  NULL, 2, NULL, 5, 2),
 ('Password reset for finance portal',   'Locked out after three failed attempts.',                  'Low',     'Resolved',    DATE_SUB(NOW(), INTERVAL 30 HOUR), DATE_SUB(NOW(), INTERVAL 28 HOUR), 3, 1, 4, NULL),
 ('Suspicious email with attachment',    'Received an invoice from an unknown sender, did not open.','Critical','In Progress', DATE_SUB(NOW(), INTERVAL 3 HOUR),  NULL, 5, 5, 6, 5),
 ('Desktop very slow after update',      'Takes 10 minutes to log in since last Windows update.',    'High',    'Resolved',    DATE_SUB(NOW(), INTERVAL 50 HOUR), DATE_SUB(NOW(), INTERVAL 30 HOUR), 6, 3, 1, 6),
 ('Install Adobe Acrobat Pro',           'Need Pro to edit contracts.',                              'Low',     'Pending',     DATE_SUB(NOW(), INTERVAL 40 HOUR), NULL, 7, 2, 2, 7),
 ('Wi-Fi not available on floor 2',      'Several people on Finance cannot connect.',                'High',    'Open',        DATE_SUB(NOW(), INTERVAL 9 HOUR),  NULL, 8, 4, 3, 8),
 ('Request access to GitLab repo',       'New project needs write access to payments-service.',      'Medium',  'Resolved',    DATE_SUB(NOW(), INTERVAL 26 HOUR), DATE_SUB(NOW(), INTERVAL 18 HOUR), 9, 1, 4, NULL),
 ('Printer jams on every print job',     'Paper jam error after first page.',                        'Medium',  'In Progress', DATE_SUB(NOW(), INTERVAL 60 HOUR), NULL, 11, 2, 1, 11),
 ('Zoom audio not working',              'Microphone is not detected in Zoom, works elsewhere.',     'Medium',  'Resolved',    DATE_SUB(NOW(), INTERVAL 14 HOUR), DATE_SUB(NOW(), INTERVAL 12 HOUR), 10, 2, 2, 10),
 ('Laptop battery drains in an hour',    'Battery health shows 40 percent.',                         'Low',     'Open',        DATE_SUB(NOW(), INTERVAL 110 HOUR),NULL, 12, NULL, 1, 12),
 ('Cannot access shared drive',          'Permission denied on the Sales share.',                    'High',    'Resolved',    DATE_SUB(NOW(), INTERVAL 22 HOUR), DATE_SUB(NOW(), INTERVAL 19 HOUR), 3, 1, 4, 3),
 ('Laptop keyboard keys not responding', 'Several keys stopped working.',                            'Medium',  'Resolved',    DATE_SUB(NOW(), INTERVAL 72 HOUR), DATE_SUB(NOW(), INTERVAL 40 HOUR), 1, 3, 1, 1),
 ('VPN certificate expired',             'Client says certificate invalid.',                         'Critical','Resolved',    DATE_SUB(NOW(), INTERVAL 12 HOUR), DATE_SUB(NOW(), INTERVAL 11 HOUR), 4, 4, 3, 4),
 ('Antivirus flagged a downloaded file', 'Warning popup after downloading a PDF.',                   'High',    'Resolved',    DATE_SUB(NOW(), INTERVAL 18 HOUR), DATE_SUB(NOW(), INTERVAL 16 HOUR), 9, 5, 6, 9),
 ('Teams meetings freeze',               'Video freezes after 10 minutes.',                          'Low',     'Closed',      DATE_SUB(NOW(), INTERVAL 96 HOUR), DATE_SUB(NOW(), INTERVAL 80 HOUR), 2, 2, 5, 2),
 ('Excel macro stops working',           'Macro error after Office update.',                         'Medium',  'In Progress', DATE_SUB(NOW(), INTERVAL 8 HOUR),  NULL, 8, 2, 2, 8),
 ('New joiner laptop setup',             'Prepare a laptop and accounts for a new hire on Monday.',  'Medium',  'Open',        DATE_SUB(NOW(), INTERVAL 2 HOUR),  NULL, 10, 1, 4, NULL),
 ('Desktop monitor flickering',          'Screen flickers every few seconds.',                       'Low',     'Resolved',    DATE_SUB(NOW(), INTERVAL 52 HOUR), DATE_SUB(NOW(), INTERVAL 30 HOUR), 6, 3, 1, 6);

INSERT INTO ticket_comments (ticket_id, author_type, author_id, comment_text, created_at) VALUES
 (1, 'User',  1, 'Tried a different charger and held the power button for 30 seconds, still nothing.', DATE_SUB(NOW(), INTERVAL 29 HOUR)),
 (1, 'Agent', 3, 'Likely a motherboard or battery fault. Arranging a loaner and booking a hardware check.', DATE_SUB(NOW(), INTERVAL 27 HOUR)),
 (2, 'Agent', 4, 'Checking gateway logs for your user. Please note the exact time of the next drop.', DATE_SUB(NOW(), INTERVAL 18 HOUR)),
 (2, 'User',  4, 'Dropped at 11:42 and again at 11:55.', DATE_SUB(NOW(), INTERVAL 17 HOUR)),
 (3, 'User',  2, 'Happens every time I click the calendar tab.', DATE_SUB(NOW(), INTERVAL 4 HOUR)),
 (4, 'Agent', 1, 'Password reset link sent to your registered phone. Please confirm you can log in.', DATE_SUB(NOW(), INTERVAL 29 HOUR)),
 (4, 'User',  3, 'Logged in fine, thank you.', DATE_SUB(NOW(), INTERVAL 28 HOUR)),
 (5, 'Agent', 5, 'Please do not open the attachment. The message has been quarantined and I am tracing the sender.', DATE_SUB(NOW(), INTERVAL 2 HOUR)),
 (6, 'Agent', 3, 'Found a failed driver update. Rolled back and re-ran the update.', DATE_SUB(NOW(), INTERVAL 31 HOUR)),
 (7, 'Agent', 2, 'Waiting for license approval from your manager.', DATE_SUB(NOW(), INTERVAL 35 HOUR)),
 (8, 'Agent', 4, 'Access point on floor 2 is offline. Replacement is on the way.', DATE_SUB(NOW(), INTERVAL 7 HOUR)),
 (10,'Agent', 2, 'Cleaned the rollers, still jamming. Ordering a replacement tray.', DATE_SUB(NOW(), INTERVAL 40 HOUR)),
 (12,'User', 12, 'Any update on this? The battery is getting worse.', DATE_SUB(NOW(), INTERVAL 20 HOUR)),
 (15,'Agent', 4, 'Certificate reissued. Please reconnect the VPN client.', DATE_SUB(NOW(), INTERVAL 11 HOUR)),
 (16,'Agent', 5, 'False positive confirmed. File is safe.', DATE_SUB(NOW(), INTERVAL 16 HOUR)),
 (18,'Agent', 2, 'Reproduced the macro error, testing a fix.', DATE_SUB(NOW(), INTERVAL 6 HOUR));

-- Default logins. Passwords are stored as salted hashes (never plain text):
--   admin@helpdesk.com           password: Admin@123
--   every agent email            password: Agent@123
--   every employee email         password: Employee@123
INSERT INTO auth_accounts (email, password_hash, role, user_id, agent_id) VALUES
  ('admin@helpdesk.com', 'scrypt$2c3867321d457be2fd53197cad43f1e0$9c72c08c2186473ccb28ced3cdd65a602b513a68c46227891b0a9487c241fb16c79736c6af2117e1d55ea4d79c661c157266d041b3fb1c6fdd653c8b64fe6a5b', 'admin', NULL, NULL),
  ('tanvi.desai@helpdesk.com', 'scrypt$0f9e1b543955dbc18f3b6a4207a91bf5$24b354ca405401442a6592b3b448ed398b732962230446c92429bd4360a9cacea2866e64f0f28fe09b15ac5ae7dbce4a629fb34835ecfdce9c45c588e495ccf6', 'agent', NULL, 1),
  ('rahul.khanna@helpdesk.com', 'scrypt$710a20639164f99db740c5d4e4c4bf60$11d4df7466ad3de43ac68428eb251a2c26ea5363b1d83b7829a90548a1a6d43e9be575b754858d53af1b4df1cb5a3451955812ebed035021e85ecc69cc51dccf', 'agent', NULL, 2),
  ('sana.qureshi@helpdesk.com', 'scrypt$8359601b369752b1034eeeb793313a97$416878b9197ccc8192f609070f365da3f5138b4dab112db199ca282e7c98953afc75b55accf8ac3ea89885444c424dd738037524ed735fc23a056b09a4bcae18', 'agent', NULL, 3),
  ('manish.pillai@helpdesk.com', 'scrypt$879fc1fe2e69e5b1e5f6c882af534dfc$f0955616b686a4a7328d9403f1fd11867c0766b4adf7dce1ad0c517fd883a8a28be7a71f1b9e3d38f7b01190083a5799fa2b9b7080c2f3a54cf25a8b893bb205', 'agent', NULL, 4),
  ('leela.menon@helpdesk.com', 'scrypt$623975a46e575b71f05d2404dac5d2c1$59087c40b843b9175cdc7e3d0ef0719a6610afb55d75f97f0b83271e7d187020f0ed3a4b28ae90e4e725d6cfb4ba55cf79364c803a9d90bdeae8f6b911e9b724', 'agent', NULL, 5),
  ('aarav.mehta@company.com', 'scrypt$be5295ab3cb4e7b7536dde10f22a4b82$19907b8116c8c66659f587a0728cfabe586f234b60c4bf2e325d86f9789bb4b443ac4da1ae33ad05c2f5b3a3757db744382755a30db6592112570f12ed6f63da', 'employee', 1, NULL),
  ('priya.sharma@company.com', 'scrypt$4d435ea0dcbf2fc1b1eb9b684d87dfcf$f549aea39d788c399b6232c17ac041d1ab9a125639d19967b1e66f5ffa8e3278d37e73bd5df6ab6448cba77c024cd82f1526b35842ea6c3624e993c979942b1d', 'employee', 2, NULL),
  ('rohan.verma@company.com', 'scrypt$76e8cbb0a1cf2860f03151819e37a5a5$5da3d64cd400d139c141e3ffe29ca7c2a5a0bff31d9c6219d13cb231eb4b45236b7a216789ddc22fbecb4432ddffc2f0dc816f943b1791542411c570f81fc7d9', 'employee', 3, NULL),
  ('ananya.iyer@company.com', 'scrypt$17db40f77da0de33f17a2403e61ac2b6$b7e3b8be102301b6df2b21ca8881dce2cad3b13b7274bf616f2a3ef5a8ffad57e9f19599b0af448bc88fa6a03b5de20f3aa65deda02446e4c3b1edbadfc20792', 'employee', 4, NULL),
  ('kabir.singh@company.com', 'scrypt$43f4ade582dad25a194e0eb636fd2305$6d26a545df9fa8495729f626eb1e352f322324a3301848dfa49f2aaa14eec44ef2ab6b71b1d21cff73ff1f6f7a59da91b3ece8347b7cfc48b01ba63566454e4b', 'employee', 5, NULL),
  ('neha.kapoor@company.com', 'scrypt$ec8578be0abd5d994ea004b757090137$9fe1cada0741afb46f94ae45299d850fec18b27102b6e51733ede46e477e39a743a0b959600aa26f4671c237d69c64dfdf1e32a4b35fa28158ebb9bbe8a2f61f', 'employee', 6, NULL),
  ('vikram.rao@company.com', 'scrypt$c0d4a03e85661bfd42a41080843ec2ff$dfd309900636923e7a63544b299d2753291febd6ff220741865daf32879a61d0c7b8a243137fab99ab8fc369b7339758c3d52965ab1aa7330c90e8761bbe9e69', 'employee', 7, NULL),
  ('sneha.joshi@company.com', 'scrypt$e4b5aea053c1c93d925891cfe7f9f449$743e7c4955193744b14e34a73c83b1e3598b93924fd4c9fea5220faa770ccfa339323362607be66d6547535e4edee175805b842043c9be268d509cddc230a823', 'employee', 8, NULL),
  ('arjun.nair@company.com', 'scrypt$282a05e3787dbb0769125b5c3c85a0a3$2132b83c58f20ddab3963b50103e240de5b978ca201cb254cbc100f938fb3c8cb42d7b48e1ee8c335e8f7c59c4a857582a06e1127ee8fbb4a20dd5870aa8437b', 'employee', 9, NULL),
  ('meera.gupta@company.com', 'scrypt$ee929efcec8611c495df9fa2524e218f$526c8bfd80ac5bc52e68acc32872b6de3e3aaa87d2e8a7b6aaa27ed5e22921d2e265bf07f4851f60ce9c22a15ea72391800f750ed8d00ed4c32aa85a6857e53e', 'employee', 10, NULL),
  ('dev.malhotra@company.com', 'scrypt$e28474aa0e1d41870fce151d98e26c4b$9d898219df584e0f16d72883f491d166ad952c93d9d8b1a0d33702510000ffe9f7f11faab117606aafc02afc0854376302340cdcea5bd27defc94d2cbf5c3f49', 'employee', 11, NULL),
  ('ishita.bose@company.com', 'scrypt$c0a484db117782f070448376ae0b9091$53b3e143ab748fa9b1e0737de616f84b0adf6976aac1468740038c01387d8805a10ea04ff81dd40eea9715fac0aff9206d92907d977a2a62fc2017feedf9ce29', 'employee', 12, NULL);

-- Quick check
SELECT 'tickets' AS tbl, COUNT(*) AS rows_loaded FROM tickets
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'agents', COUNT(*) FROM agents
UNION ALL SELECT 'assets', COUNT(*) FROM assets
UNION ALL SELECT 'sla_policies', COUNT(*) FROM sla_policies
UNION ALL SELECT 'auth_accounts', COUNT(*) FROM auth_accounts;