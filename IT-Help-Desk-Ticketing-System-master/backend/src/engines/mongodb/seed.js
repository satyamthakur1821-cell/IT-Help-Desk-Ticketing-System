// Sample data for MongoDB. Run `npm run seed` to wipe and reload everything.
// The server also runs this automatically the first time it finds an empty database.
//
// Demo logins (passwords are stored as salted scrypt hashes, never plain text):
//   admin@helpdesk.com      Admin@123
//   any agent email         Agent@123
//   any employee email      Employee@123
require('dotenv').config();

const models = require('./models');

const {
  Counter, Department, User, Agent, Category, SlaPolicy, Asset, Ticket, Comment, Account,
} = models;

const departments = [
  [1, 'Finance', 'Delhi HQ - Floor 2'],
  [2, 'Human Resources', 'Delhi HQ - Floor 1'],
  [3, 'Sales', 'Gurugram Office'],
  [4, 'Engineering', 'Noida Tech Park'],
  [5, 'Operations', 'Delhi HQ - Floor 3'],
].map(([dept_id, dept_name, location]) => ({ dept_id, dept_name, location }));

const users = [
  [1, 'Aarav Mehta', 'aarav.mehta@company.com', 1],
  [2, 'Priya Sharma', 'priya.sharma@company.com', 2],
  [3, 'Rohan Verma', 'rohan.verma@company.com', 3],
  [4, 'Ananya Iyer', 'ananya.iyer@company.com', 4],
  [5, 'Kabir Singh', 'kabir.singh@company.com', 4],
  [6, 'Neha Kapoor', 'neha.kapoor@company.com', 5],
  [7, 'Vikram Rao', 'vikram.rao@company.com', 3],
  [8, 'Sneha Joshi', 'sneha.joshi@company.com', 1],
  [9, 'Arjun Nair', 'arjun.nair@company.com', 4],
  [10, 'Meera Gupta', 'meera.gupta@company.com', 2],
  [11, 'Dev Malhotra', 'dev.malhotra@company.com', 5],
  [12, 'Ishita Bose', 'ishita.bose@company.com', 3],
].map(([user_id, full_name, email, dept_id]) => ({ user_id, full_name, email, dept_id }));

const agents = [
  [1, 'Tanvi Desai', 'tanvi.desai@helpdesk.com', 'L1', 'Accounts & Access'],
  [2, 'Rahul Khanna', 'rahul.khanna@helpdesk.com', 'L1', 'Desktop Support'],
  [3, 'Sana Qureshi', 'sana.qureshi@helpdesk.com', 'L2', 'Hardware & Devices'],
  [4, 'Manish Pillai', 'manish.pillai@helpdesk.com', 'L2', 'Network & VPN'],
  [5, 'Dr. Leela Menon', 'leela.menon@helpdesk.com', 'L3', 'Security & Infrastructure'],
].map(([agent_id, agent_name, email, support_tier, specialization]) => ({
  agent_id, agent_name, email, support_tier, specialization,
}));

const categories = [
  [1, 'Hardware', 'Laptops, monitors, printers and peripherals'],
  [2, 'Software', 'Application installs, crashes and licensing'],
  [3, 'Network & VPN', 'Wi-Fi, LAN and remote access issues'],
  [4, 'Access & Accounts', 'Passwords, permissions and onboarding'],
  [5, 'Email & Collaboration', 'Mail, calendar and chat tools'],
  [6, 'Security', 'Phishing, malware and suspicious activity'],
].map(([category_id, category_name, description]) => ({ category_id, category_name, description }));

// [category_id, Critical, High, Medium, Low]
const slaTable = [
  [1, 4, 12, 48, 96],
  [2, 4, 10, 36, 72],
  [3, 2, 6, 24, 72],
  [4, 2, 8, 24, 48],
  [5, 4, 8, 24, 72],
  [6, 1, 4, 24, 72],
];
const slaPolicies = slaTable.flatMap(([category_id, critical, high, medium, low]) => [
  { category_id, priority: 'Critical', sla_hours: critical },
  { category_id, priority: 'High', sla_hours: high },
  { category_id, priority: 'Medium', sla_hours: medium },
  { category_id, priority: 'Low', sla_hours: low },
]);

const assets = [
  [1, 'LT-1001', 'Laptop', 'Dell Latitude 5440', 1],
  [2, 'LT-1002', 'Laptop', 'Lenovo ThinkPad T14', 2],
  [3, 'LT-1003', 'Laptop', 'HP EliteBook 840', 3],
  [4, 'LT-1004', 'Laptop', 'MacBook Pro 14', 4],
  [5, 'LT-1005', 'Laptop', 'Dell Latitude 5440', 5],
  [6, 'DT-2001', 'Desktop', 'HP ProDesk 400', 6],
  [7, 'LT-1007', 'Laptop', 'Lenovo ThinkPad T14', 7],
  [8, 'LT-1008', 'Laptop', 'HP EliteBook 840', 8],
  [9, 'LT-1009', 'Laptop', 'MacBook Pro 16', 9],
  [10, 'DT-2002', 'Desktop', 'Dell OptiPlex 7010', 10],
  [11, 'PR-3001', 'Printer', 'HP LaserJet Pro M404', 11],
  [12, 'LT-1012', 'Laptop', 'Dell Latitude 5440', 12],
  [13, 'MN-4001', 'Monitor', 'Dell U2723QE (spare)', null],
].map(([asset_id, asset_tag, asset_type, model, assigned_user_id]) => ({
  asset_id, asset_tag, asset_type, model, assigned_user_id,
}));

// [title, description, priority, status, createdHoursAgo, resolvedHoursAgo, requester, agent, category, asset]
const ticketRows = [
  ['Laptop will not power on', 'Black screen, no charging light since this morning.', 'Critical', 'Open', 30, null, 1, 3, 1, 1],
  ['VPN disconnects every few minutes', 'Drops during video calls, have to reconnect each time.', 'High', 'In Progress', 20, null, 4, 4, 3, 4],
  ['Outlook crashes when opening calendar', 'Crash on launch of calendar view.', 'Medium', 'Open', 5, null, 2, null, 5, 2],
  ['Password reset for finance portal', 'Locked out after three failed attempts.', 'Low', 'Resolved', 30, 28, 3, 1, 4, null],
  ['Suspicious email with attachment', 'Received an invoice from an unknown sender, did not open.', 'Critical', 'In Progress', 3, null, 5, 5, 6, 5],
  ['Desktop very slow after update', 'Takes 10 minutes to log in since last Windows update.', 'High', 'Resolved', 50, 30, 6, 3, 1, 6],
  ['Install Adobe Acrobat Pro', 'Need Pro to edit contracts.', 'Low', 'Pending', 40, null, 7, 2, 2, 7],
  ['Wi-Fi not available on floor 2', 'Several people on Finance cannot connect.', 'High', 'Open', 9, null, 8, 4, 3, 8],
  ['Request access to GitLab repo', 'New project needs write access to payments-service.', 'Medium', 'Resolved', 26, 18, 9, 1, 4, null],
  ['Printer jams on every print job', 'Paper jam error after first page.', 'Medium', 'In Progress', 60, null, 11, 2, 1, 11],
  ['Zoom audio not working', 'Microphone is not detected in Zoom, works elsewhere.', 'Medium', 'Resolved', 14, 12, 10, 2, 2, 10],
  ['Laptop battery drains in an hour', 'Battery health shows 40 percent.', 'Low', 'Open', 110, null, 12, null, 1, 12],
  ['Cannot access shared drive', 'Permission denied on the Sales share.', 'High', 'Resolved', 22, 19, 3, 1, 4, 3],
  ['Laptop keyboard keys not responding', 'Several keys stopped working.', 'Medium', 'Resolved', 72, 40, 1, 3, 1, 1],
  ['VPN certificate expired', 'Client says certificate invalid.', 'Critical', 'Resolved', 12, 11, 4, 4, 3, 4],
  ['Antivirus flagged a downloaded file', 'Warning popup after downloading a PDF.', 'High', 'Resolved', 18, 16, 9, 5, 6, 9],
  ['Teams meetings freeze', 'Video freezes after 10 minutes.', 'Low', 'Closed', 96, 80, 2, 2, 5, 2],
  ['Excel macro stops working', 'Macro error after Office update.', 'Medium', 'In Progress', 8, null, 8, 2, 2, 8],
  ['New joiner laptop setup', 'Prepare a laptop and accounts for a new hire on Monday.', 'Medium', 'Open', 2, null, 10, 1, 4, null],
  ['Desktop monitor flickering', 'Screen flickers every few seconds.', 'Low', 'Resolved', 52, 30, 6, 3, 1, 6],
];

// [ticket_id, author_type, author_id, text, hoursAgo]
const commentRows = [
  [1, 'User', 1, 'Tried a different charger and held the power button for 30 seconds, still nothing.', 29],
  [1, 'Agent', 3, 'Likely a motherboard or battery fault. Arranging a loaner and booking a hardware check.', 27],
  [2, 'Agent', 4, 'Checking gateway logs for your user. Please note the exact time of the next drop.', 18],
  [2, 'User', 4, 'Dropped at 11:42 and again at 11:55.', 17],
  [3, 'User', 2, 'Happens every time I click the calendar tab.', 4],
  [4, 'Agent', 1, 'Password reset link sent to your registered phone. Please confirm you can log in.', 29],
  [4, 'User', 3, 'Logged in fine, thank you.', 28],
  [5, 'Agent', 5, 'Please do not open the attachment. The message has been quarantined and I am tracing the sender.', 2],
  [6, 'Agent', 3, 'Found a failed driver update. Rolled back and re-ran the update.', 31],
  [7, 'Agent', 2, 'Waiting for license approval from your manager.', 35],
  [8, 'Agent', 4, 'Access point on floor 2 is offline. Replacement is on the way.', 7],
  [10, 'Agent', 2, 'Cleaned the rollers, still jamming. Ordering a replacement tray.', 40],
  [12, 'User', 12, 'Any update on this? The battery is getting worse.', 20],
  [15, 'Agent', 4, 'Certificate reissued. Please reconnect the VPN client.', 11],
  [16, 'Agent', 5, 'False positive confirmed. File is safe.', 16],
  [18, 'Agent', 2, 'Reproduced the macro error, testing a fix.', 6],
];

const accounts = [
  ['admin@helpdesk.com', 'scrypt$2c3867321d457be2fd53197cad43f1e0$9c72c08c2186473ccb28ced3cdd65a602b513a68c46227891b0a9487c241fb16c79736c6af2117e1d55ea4d79c661c157266d041b3fb1c6fdd653c8b64fe6a5b', 'admin', null, null],
  ['tanvi.desai@helpdesk.com', 'scrypt$0f9e1b543955dbc18f3b6a4207a91bf5$24b354ca405401442a6592b3b448ed398b732962230446c92429bd4360a9cacea2866e64f0f28fe09b15ac5ae7dbce4a629fb34835ecfdce9c45c588e495ccf6', 'agent', null, 1],
  ['rahul.khanna@helpdesk.com', 'scrypt$710a20639164f99db740c5d4e4c4bf60$11d4df7466ad3de43ac68428eb251a2c26ea5363b1d83b7829a90548a1a6d43e9be575b754858d53af1b4df1cb5a3451955812ebed035021e85ecc69cc51dccf', 'agent', null, 2],
  ['sana.qureshi@helpdesk.com', 'scrypt$8359601b369752b1034eeeb793313a97$416878b9197ccc8192f609070f365da3f5138b4dab112db199ca282e7c98953afc75b55accf8ac3ea89885444c424dd738037524ed735fc23a056b09a4bcae18', 'agent', null, 3],
  ['manish.pillai@helpdesk.com', 'scrypt$879fc1fe2e69e5b1e5f6c882af534dfc$f0955616b686a4a7328d9403f1fd11867c0766b4adf7dce1ad0c517fd883a8a28be7a71f1b9e3d38f7b01190083a5799fa2b9b7080c2f3a54cf25a8b893bb205', 'agent', null, 4],
  ['leela.menon@helpdesk.com', 'scrypt$623975a46e575b71f05d2404dac5d2c1$59087c40b843b9175cdc7e3d0ef0719a6610afb55d75f97f0b83271e7d187020f0ed3a4b28ae90e4e725d6cfb4ba55cf79364c803a9d90bdeae8f6b911e9b724', 'agent', null, 5],
  ['aarav.mehta@company.com', 'scrypt$be5295ab3cb4e7b7536dde10f22a4b82$19907b8116c8c66659f587a0728cfabe586f234b60c4bf2e325d86f9789bb4b443ac4da1ae33ad05c2f5b3a3757db744382755a30db6592112570f12ed6f63da', 'employee', 1, null],
  ['priya.sharma@company.com', 'scrypt$4d435ea0dcbf2fc1b1eb9b684d87dfcf$f549aea39d788c399b6232c17ac041d1ab9a125639d19967b1e66f5ffa8e3278d37e73bd5df6ab6448cba77c024cd82f1526b35842ea6c3624e993c979942b1d', 'employee', 2, null],
  ['rohan.verma@company.com', 'scrypt$76e8cbb0a1cf2860f03151819e37a5a5$5da3d64cd400d139c141e3ffe29ca7c2a5a0bff31d9c6219d13cb231eb4b45236b7a216789ddc22fbecb4432ddffc2f0dc816f943b1791542411c570f81fc7d9', 'employee', 3, null],
  ['ananya.iyer@company.com', 'scrypt$17db40f77da0de33f17a2403e61ac2b6$b7e3b8be102301b6df2b21ca8881dce2cad3b13b7274bf616f2a3ef5a8ffad57e9f19599b0af448bc88fa6a03b5de20f3aa65deda02446e4c3b1edbadfc20792', 'employee', 4, null],
  ['kabir.singh@company.com', 'scrypt$43f4ade582dad25a194e0eb636fd2305$6d26a545df9fa8495729f626eb1e352f322324a3301848dfa49f2aaa14eec44ef2ab6b71b1d21cff73ff1f6f7a59da91b3ece8347b7cfc48b01ba63566454e4b', 'employee', 5, null],
  ['neha.kapoor@company.com', 'scrypt$ec8578be0abd5d994ea004b757090137$9fe1cada0741afb46f94ae45299d850fec18b27102b6e51733ede46e477e39a743a0b959600aa26f4671c237d69c64dfdf1e32a4b35fa28158ebb9bbe8a2f61f', 'employee', 6, null],
  ['vikram.rao@company.com', 'scrypt$c0d4a03e85661bfd42a41080843ec2ff$dfd309900636923e7a63544b299d2753291febd6ff220741865daf32879a61d0c7b8a243137fab99ab8fc369b7339758c3d52965ab1aa7330c90e8761bbe9e69', 'employee', 7, null],
  ['sneha.joshi@company.com', 'scrypt$e4b5aea053c1c93d925891cfe7f9f449$743e7c4955193744b14e34a73c83b1e3598b93924fd4c9fea5220faa770ccfa339323362607be66d6547535e4edee175805b842043c9be268d509cddc230a823', 'employee', 8, null],
  ['arjun.nair@company.com', 'scrypt$282a05e3787dbb0769125b5c3c85a0a3$2132b83c58f20ddab3963b50103e240de5b978ca201cb254cbc100f938fb3c8cb42d7b48e1ee8c335e8f7c59c4a857582a06e1127ee8fbb4a20dd5870aa8437b', 'employee', 9, null],
  ['meera.gupta@company.com', 'scrypt$ee929efcec8611c495df9fa2524e218f$526c8bfd80ac5bc52e68acc32872b6de3e3aaa87d2e8a7b6aaa27ed5e22921d2e265bf07f4851f60ce9c22a15ea72391800f750ed8d00ed4c32aa85a6857e53e', 'employee', 10, null],
  ['dev.malhotra@company.com', 'scrypt$e28474aa0e1d41870fce151d98e26c4b$9d898219df584e0f16d72883f491d166ad952c93d9d8b1a0d33702510000ffe9f7f11faab117606aafc02afc0854376302340cdcea5bd27defc94d2cbf5c3f49', 'employee', 11, null],
  ['ishita.bose@company.com', 'scrypt$c0a484db117782f070448376ae0b9091$53b3e143ab748fa9b1e0737de616f84b0adf6976aac1468740038c01387d8805a10ea04ff81dd40eea9715fac0aff9206d92907d977a2a62fc2017feedf9ce29', 'employee', 12, null],
].map(([email, password_hash, role, user_id, agent_id], index) => ({
  account_id: index + 1, email, password_hash, role, user_id, agent_id,
}));

function hoursAgo(now, hours) {
  return hours == null ? null : new Date(now - hours * 3600 * 1000);
}

async function seed({ log = console.log } = {}) {
  const now = Date.now();
  const all = [Counter, Department, User, Agent, Category, SlaPolicy, Asset, Ticket, Comment, Account];
  await Promise.all(all.map((M) => M.deleteMany({})));
  await Promise.all(all.map((M) => M.syncIndexes()));

  const tickets = ticketRows.map((row, index) => ({
    ticket_id: index + 1,
    title: row[0],
    description: row[1],
    priority: row[2],
    status: row[3],
    created_at: hoursAgo(now, row[4]),
    resolved_at: hoursAgo(now, row[5]),
    requester_id: row[6],
    agent_id: row[7],
    category_id: row[8],
    asset_id: row[9],
  }));
  const comments = commentRows.map(([ticket_id, author_type, author_id, comment_text, ago], index) => ({
    comment_id: index + 1, ticket_id, author_type, author_id, comment_text, created_at: hoursAgo(now, ago),
  }));

  await Department.insertMany(departments);
  await User.insertMany(users);
  await Agent.insertMany(agents);
  await Category.insertMany(categories);
  await SlaPolicy.insertMany(slaPolicies);
  await Asset.insertMany(assets);
  await Ticket.insertMany(tickets);
  await Comment.insertMany(comments);
  await Account.insertMany(accounts);

  // Continue numbering after the seeded rows.
  await Counter.insertMany([
    { _id: 'departments', seq: departments.length },
    { _id: 'users', seq: users.length },
    { _id: 'agents', seq: agents.length },
    { _id: 'categories', seq: categories.length },
    { _id: 'assets', seq: assets.length },
    { _id: 'tickets', seq: tickets.length },
    { _id: 'ticket_comments', seq: comments.length },
    { _id: 'auth_accounts', seq: accounts.length },
  ]);

  log(`Seeded MongoDB: ${tickets.length} tickets, ${users.length} employees, ${agents.length} agents, ${assets.length} assets, ${slaPolicies.length} SLA policies, ${accounts.length} logins.`);
}

async function seedIfEmpty() {
  const count = await Account.estimatedDocumentCount();
  if (count === 0) {
    console.log('Empty database detected. Loading sample data…');
    await seed();
  }
}

module.exports = { seed, seedIfEmpty };

if (require.main === module) {
  const { connectDB, disconnectDB, MONGODB_URI } = require('./db');
  connectDB()
    .then(() => seed())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(`Seeding failed (${MONGODB_URI}):`, err.message);
      process.exit(1);
    });
}
