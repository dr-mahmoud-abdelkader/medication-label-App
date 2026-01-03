const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(cors({
  origin: ['http://localhost:5000', 'http://localhost:3000', 'https://*.replit.dev'],
  credentials: true
}));
app.use(express.json());

// COMPREHENSIVE REQUEST LOGGING MIDDLEWARE
app.use((req, res, next) => {
  console.log('\n📨 ========== INCOMING REQUEST ==========');
  console.log(`📨 ${req.method} ${req.originalUrl}`);
  console.log('📨 Headers:', JSON.stringify(req.headers, null, 2));

  if (req.method === 'POST' || req.method === 'PUT') {
    console.log('📨 Request Body:', JSON.stringify(req.body, null, 2));
    console.log('📨 Body Type:', typeof req.body);
    console.log('📨 Body Keys:', Object.keys(req.body || {}));
  }

  console.log('📨 Query Params:', req.query);
  console.log('📨 =======================================\n');

  // Store the original response methods
  const originalSend = res.send;
  const originalJson = res.json;

  // Override res.json to log responses
  res.json = function(data) {
    console.log('\n📤 ========== OUTGOING RESPONSE ==========');
    console.log(`📤 Status: ${res.statusCode}`);
    console.log('📤 Response Data:', JSON.stringify(data, null, 2));
    console.log('📤 ========================================\n');
    return originalJson.call(this, data);
  };

  // Override res.send for other response types
  res.send = function(data) {
    console.log('\n📤 ========== OUTGOING RESPONSE ==========');
    console.log(`📤 Status: ${res.statusCode}`);
    console.log('📤 Response Data (raw):', data);
    console.log('📤 ========================================\n');
    return originalSend.call(this, data);
  };

  next();
});

// Connect to SQLite database
const dbPath = path.join(__dirname, 'medications.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Error connecting to database:', err.message);
    console.error('❌ Database path:', dbPath);
    console.error('❌ Error details:', err);
  } else {
    console.log('✅ Connected to SQLite database:', dbPath);
    // Check if tables exist
    checkDatabaseTables();
  }
});

// Check and create tables if they don't exist - UPDATED
function checkDatabaseTables() {
  console.log('🔍 Checking database tables...');

  const tables = [
    // tblUsers table
    `CREATE TABLE IF NOT EXISTS tblUsers (
      UserID INTEGER PRIMARY KEY AUTOINCREMENT,
      UserName TEXT UNIQUE NOT NULL,
      Password TEXT,
      FullName TEXT,
      AccessLevel TEXT DEFAULT 'User',
      IsActive BOOLEAN DEFAULT 1,
      LastLogin DATETIME,
      CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // tblPatients table - WITHOUT CreatedDate (matching your actual DB schema)
    `CREATE TABLE IF NOT EXISTS tblPatients (
      PatientID NUMERIC,
      Year NUMERIC,
      PatientName TEXT,
      NationalID NUMERIC,
      PRIMARY KEY (PatientID, Year)
    )`,

    `CREATE TABLE IF NOT EXISTS tblDrugs (
      DrugID INTEGER PRIMARY KEY AUTOINCREMENT,
      DrugName TEXT NOT NULL,
      InternationalCode TEXT,
      CreatedDate DATETIME,
      active_ingredient TEXT,
      requires_expiry_date BOOLEAN DEFAULT 'TRUE'
    )`,

    `CREATE TABLE IF NOT EXISTS tblUsageInstructions (
      InstructionID INTEGER PRIMARY KEY AUTOINCREMENT,
      DrugName TEXT NOT NULL,
      InstructionText TEXT NOT NULL,
      CreatedDate DATETIME
    )`,

    `CREATE TABLE IF NOT EXISTS tblMedicationGroups (
      GroupID INTEGER PRIMARY KEY AUTOINCREMENT,
      GroupName TEXT NOT NULL UNIQUE,
      Description TEXT,
      CreatedBy INTEGER,
      CreatedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      IsActive BOOLEAN DEFAULT 1
    )`,

    `CREATE TABLE IF NOT EXISTS tblMedicationGroupItems (
      GroupItemID INTEGER PRIMARY KEY AUTOINCREMENT,
      GroupID INTEGER NOT NULL,
      DrugID INTEGER NOT NULL,
      DefaultQuantity INTEGER DEFAULT 1,
      DisplayOrder INTEGER DEFAULT 0,
      CreatedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(GroupID, DrugID)
    )`,

    `CREATE TABLE IF NOT EXISTS tblPrintedLabelsAudit (
      AuditID INTEGER PRIMARY KEY AUTOINCREMENT,
      PatientID NUMERIC,
      PatientYear NUMERIC,
      PatientName TEXT,
      DrugName TEXT,
      InstructionText TEXT,
      PrintDateTime DATETIME DEFAULT CURRENT_TIMESTAMP,
      PrintedBy TEXT,
      ExpiryDate TEXT
    )`
  ];

  tables.forEach((sql, index) => {
    db.run(sql, (err) => {
      if (err) {
        console.error(`❌ Error creating table ${index + 1}:`, err.message);
        console.error(`❌ SQL: ${sql}`);
      } else {
        console.log(`✅ Table ${index + 1} checked/created`);
      }
    });
  });
}

// Helper function to run SQL queries with promises
function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    console.log('🔍 SQL Query:', sql);
    console.log('🔍 SQL Params:', params);

    db.run(sql, params, function(err) {
      if (err) {
        console.error('❌ SQL Error:', err.message);
        console.error('❌ SQL Code:', err.code);
        console.error('❌ Full SQL:', sql);
        console.error('❌ Full Params:', params);
        reject(err);
      } else {
        console.log('✅ SQL Success - Last ID:', this.lastID, 'Changes:', this.changes);
        resolve({ id: this.lastID, changes: this.changes });
      }
    });
  });
}

function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    console.log('🔍 SQL GET Query:', sql);
    console.log('🔍 SQL GET Params:', params);

    db.get(sql, params, (err, row) => {
      if (err) {
        console.error('❌ SQL GET Error:', err.message);
        reject(err);
      } else {
        console.log('✅ SQL GET Success - Row:', row);
        resolve(row);
      }
    });
  });
}

function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    console.log('🔍 SQL ALL Query:', sql);
    console.log('🔍 SQL ALL Params:', params);

    db.all(sql, params, (err, rows) => {
      if (err) {
        console.error('❌ SQL ALL Error:', err.message);
        reject(err);
      } else {
        console.log(`✅ SQL ALL Success - Rows: ${rows ? rows.length : 0}`);
        resolve(rows);
      }
    });
  });
}

// ==================== AUTHENTICATION ENDPOINTS ====================

// Login
app.post('/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log(`🔐 Login attempt: ${username}`);

    const user = await getQuery(
      `SELECT UserID, UserName, Password, FullName, AccessLevel, IsActive 
       FROM tblUsers 
       WHERE UserName = ? AND IsActive = 1`,
      [username]
    );

    if (user && user.Password === password) {
      console.log(`✅ Login successful for: ${username}`);

      await runQuery(
        `UPDATE tblUsers SET LastLogin = CURRENT_TIMESTAMP WHERE UserID = ?`,
        [user.UserID]
      );

      const { Password, ...userWithoutPassword } = user;
      const isAdmin = username === 'mahmoud_abdelkader' || 
                     user.UserName === 'mahmoud_abdelkader' || 
                     user.AccessLevel === 'Admin' || 
                     user.AccessLevel === 'admin';

      const responseUser = {
        ...userWithoutPassword,
        isAdmin: isAdmin
      };

      if (!responseUser.fullName && !responseUser.FullName) {
        responseUser.fullName = 'Administrator';
        responseUser.FullName = 'Administrator';
      }

      return res.json({
        success: true,
        message: 'Login successful',
        user: responseUser,
        token: 'mock_token_' + user.UserID
      });
    }

    console.log(`❌ Login failed for: ${username}`);
    res.status(401).json({
      success: false,
      message: 'Invalid username or password'
    });
  } catch (error) {
    console.error('❌ Login error:', error);
    console.error('❌ Login error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Server error during login',
      error: error.message
    });
  }
});

// ==================== MEDICATIONS ENDPOINTS ====================

// Get all medications with their instructions
app.get('/medications', async (req, res) => {
  try {
    const medications = await allQuery(`
      SELECT 
        d.DrugID,
        d.DrugName,
        d.active_ingredient,
        d.InternationalCode,
        d.requires_expiry_date,
        COALESCE(ui.InstructionText, 'Take as directed') as Instruction,
        d.CreatedDate
      FROM tblDrugs d
      LEFT JOIN tblUsageInstructions ui ON d.DrugName = ui.DrugName
      ORDER BY d.DrugName
    `);

    console.log(`📦 Returning ${medications.length} medications from database`);
    res.json(medications);
  } catch (error) {
    console.error('❌ Error getting medications:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Error loading medications',
      error: error.message 
    });
  }
});

// Add custom medication - FIXED with flexible field names
app.post('/medications/custom', async (req, res) => {
  try {
    console.log('\n💊 ========== ADD CUSTOM MEDICATION START ==========');
    console.log('💊 Request body received:', req.body);
    console.log('💊 Body keys:', Object.keys(req.body || {}));

    // FLEXIBLE FIELD EXTRACTION - accepts multiple field name formats
    const drugName = req.body.drugName || req.body.DrugName || req.body.name;
    const instructionText = req.body.instructionText || req.body.Instruction || req.body.InstructionText || req.body.instruction;
    const activeIngredient = req.body.activeIngredient || req.body.active_ingredient || req.body.ingredient;
    const internationalCode = req.body.internationalCode || req.body.InternationalCode || req.body.code;
    const requiresExpiryDate = req.body.requiresExpiryDate || req.body.requires_expiry_date;

    console.log('💊 Extracted fields after processing:');
    console.log('💊   drugName:', drugName, '(type:', typeof drugName, ')');
    console.log('💊   instructionText:', instructionText, '(type:', typeof instructionText, ')');
    console.log('💊   activeIngredient:', activeIngredient, '(type:', typeof activeIngredient, ')');
    console.log('💊   internationalCode:', internationalCode, '(type:', typeof internationalCode, ')');
    console.log('💊   requiresExpiryDate:', requiresExpiryDate, '(type:', typeof requiresExpiryDate, ')');

    if (!drugName) {
      console.log('❌ MISSING DRUG NAME!');
      console.log('❌ Full request body was:', req.body);

      return res.status(400).json({
        success: false,
        message: 'Drug name is required',
        debugInfo: {
          receivedFields: Object.keys(req.body || {}),
          extractedFields: {
            drugName: drugName,
            instructionText: instructionText,
            activeIngredient: activeIngredient,
            internationalCode: internationalCode,
            requiresExpiryDate: requiresExpiryDate
          },
          missingFields: {
            drugName: !drugName
          },
          fullRequestBody: req.body
        }
      });
    }

    db.serialize(async () => {
      try {
        console.log('💊 Inserting into tblDrugs...');
        const result = await runQuery(
          `INSERT INTO tblDrugs (DrugName, active_ingredient, InternationalCode, requires_expiry_date, CreatedDate) 
           VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
          [drugName, activeIngredient || '', internationalCode || '', requiresExpiryDate !== false ? 1 : 0]
        );

        const drugId = result.id;
        console.log('💊 New drug ID:', drugId);

        if (instructionText) {
          console.log('💊 Inserting instruction...');
          await runQuery(
            `INSERT INTO tblUsageInstructions (DrugName, InstructionText, CreatedDate) VALUES (?, ?, CURRENT_TIMESTAMP)`,
            [drugName, instructionText]
          );
        }

        const newMedication = await getQuery(`
          SELECT 
            d.DrugID,
            d.DrugName,
            d.active_ingredient,
            d.InternationalCode,
            d.requires_expiry_date,
            COALESCE(ui.InstructionText, 'Take as directed') as Instruction,
            d.CreatedDate
          FROM tblDrugs d
          LEFT JOIN tblUsageInstructions ui ON d.DrugName = ui.DrugName
          WHERE d.DrugID = ?
        `, [drugId]);

        console.log('✅ ADDED NEW MEDICATION SUCCESSFULLY!');
        console.log('✅ Medication name:', drugName);
        console.log('✅ Medication ID:', drugId);
        console.log('💊 ========== ADD CUSTOM MEDICATION END ==========\n');

        res.json({
          success: true,
          message: 'Medication added successfully',
          medication: newMedication,
          debugInfo: {
            drugId: drugId,
            rowsAffected: result.changes
          }
        });
      } catch (error) {
        console.error('❌ Error in medication transaction:', error);
        console.error('❌ Error stack:', error.stack);
        throw error;
      }
    });
  } catch (error) {
    console.error('\n❌ ========== ADD CUSTOM MEDICATION ERROR ==========');
    console.error('❌ Error message:', error.message);
    console.error('❌ Error code:', error.code);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ Request body that caused error:', req.body);
    console.error('❌ ==================================================\n');

    let errorMessage = 'Error adding medication';
    if (error.message.includes('UNIQUE constraint failed')) {
      errorMessage = 'Medication with this name already exists';
    } else if (error.message.includes('NOT NULL constraint failed')) {
      errorMessage = 'Missing required medication information';
    } else if (error.message.includes('no such table')) {
      errorMessage = 'Database table not found. Please restart the server.';
    }

    res.status(500).json({
      success: false,
      message: errorMessage,
      error: error.message,
      errorCode: error.code,
      debugInfo: {
        requestBody: req.body,
        timestamp: new Date().toISOString()
      }
    });
  }
});

// ==================== MEDICATION GROUPS ENDPOINTS ====================

// Get all medication groups with their drugs
app.get('/medication-groups', async (req, res) => {
  try {
    const groups = await allQuery(`
      SELECT 
        mg.GroupID as groupId,
        mg.GroupName as groupName,
        mg.Description as description,
        mg.CreatedBy as createdBy,
        mg.CreatedDate as createdAt,
        mg.IsActive as isActive,
        (
          SELECT COUNT(*) 
          FROM tblMedicationGroupItems mgi 
          WHERE mgi.GroupID = mg.GroupID
        ) as drugCount
      FROM tblMedicationGroups mg
      WHERE mg.IsActive = 1
      ORDER BY mg.GroupName
    `);

    console.log(`📦 Returning ${groups.length} medication groups`);
    res.json(groups);
  } catch (error) {
    console.error('❌ Error getting medication groups:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Error loading medication groups',
      error: error.message 
    });
  }
});

// Get single medication group with all drugs
app.get('/medication-groups/:groupId', async (req, res) => {
  try {
    const { groupId } = req.params;
    const groupIdNum = parseInt(groupId);

    console.log(`🔍 Getting medication group ID: ${groupIdNum}`);

    // Get group details
    const group = await getQuery(`
      SELECT 
        mg.GroupID as groupId,
        mg.GroupName as groupName,
        mg.Description as description,
        mg.CreatedBy as createdBy,
        mg.CreatedDate as createdAt,
        mg.IsActive as isActive
      FROM tblMedicationGroups mg
      WHERE mg.GroupID = ? AND mg.IsActive = 1
    `, [groupIdNum]);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Medication group not found'
      });
    }

    // Get all drugs in this group
    const drugs = await allQuery(`
      SELECT 
        d.DrugID as drugId,
        d.DrugName as drugName,
        d.active_ingredient as activeIngredient,
        d.InternationalCode as internationalCode,
        d.requires_expiry_date as requiresExpiryDate,
        COALESCE(ui.InstructionText, 'Take as directed') as instruction,
        mgi.DefaultQuantity as defaultQuantity,
        mgi.DisplayOrder as displayOrder,
        mgi.GroupItemID as groupItemId
      FROM tblMedicationGroupItems mgi
      INNER JOIN tblDrugs d ON mgi.DrugID = d.DrugID
      LEFT JOIN tblUsageInstructions ui ON d.DrugName = ui.DrugName
      WHERE mgi.GroupID = ?
      ORDER BY mgi.DisplayOrder, d.DrugName
    `, [groupIdNum]);

    console.log(`✅ Found group "${group.groupName}" with ${drugs.length} drugs`);

    res.json({
      success: true,
      group: {
        ...group,
        drugs: drugs,
        drugCount: drugs.length
      }
    });
  } catch (error) {
    console.error('❌ Error getting medication group:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error loading medication group',
      error: error.message
    });
  }
});

// Create new medication group
app.post('/medication-groups', async (req, res) => {
  try {
    console.log('\n🆕 ========== CREATE MEDICATION GROUP START ==========');
    console.log('🆕 Request body received:', req.body);
    console.log('🆕 Body keys:', Object.keys(req.body || {}));

    // FLEXIBLE FIELD EXTRACTION
    const groupName = req.body.groupName || req.body.GroupName || req.body.name;
    const description = req.body.description || req.body.Description;
    const createdBy = req.body.createdBy || req.body.CreatedBy || req.body.userId || 1;
    const drugs = req.body.drugs || req.body.Drugs || req.body.medications || [];

    console.log('🆕 Extracted fields:');
    console.log('🆕   groupName:', groupName);
    console.log('🆕   description:', description);
    console.log('🆕   createdBy:', createdBy);
    console.log('🆕   drugs count:', Array.isArray(drugs) ? drugs.length : 'Not an array');

    if (!groupName) {
      console.log('❌ MISSING GROUP NAME!');
      return res.status(400).json({
        success: false,
        message: 'Group name is required'
      });
    }

    // Check if group name already exists
    const existingGroup = await getQuery(
      `SELECT GroupID FROM tblMedicationGroups WHERE GroupName = ?`,
      [groupName]
    );

    if (existingGroup) {
      console.log('❌ GROUP NAME ALREADY EXISTS!');
      return res.status(400).json({
        success: false,
        message: 'Group name already exists'
      });
    }

    db.serialize(async () => {
      try {
        // Create the group
        console.log('🆕 Inserting group into database...');
        const result = await runQuery(
          `INSERT INTO tblMedicationGroups (GroupName, Description, CreatedBy, IsActive) 
           VALUES (?, ?, ?, 1)`,
          [groupName, description || '', createdBy]
        );

        const groupId = result.id;
        console.log('🆕 New group ID:', groupId);

        // Add drugs to the group if provided
        if (Array.isArray(drugs) && drugs.length > 0) {
          console.log(`🆕 Adding ${drugs.length} drugs to group...`);

          for (let i = 0; i < drugs.length; i++) {
            const drug = drugs[i];
            const drugId = drug.drugId || drug.DrugID || drug.id;

            if (drugId) {
              const defaultQuantity = drug.defaultQuantity || drug.quantity || 1;

              await runQuery(
                `INSERT INTO tblMedicationGroupItems (GroupID, DrugID, DefaultQuantity, DisplayOrder) 
                 VALUES (?, ?, ?, ?)`,
                [groupId, drugId, defaultQuantity, i]
              );

              console.log(`   ✅ Added drug ${drugId} with quantity ${defaultQuantity}`);
            }
          }
        }

        // Get the newly created group with drugs
        const newGroup = await getQuery(`
          SELECT 
            mg.GroupID as groupId,
            mg.GroupName as groupName,
            mg.Description as description,
            mg.CreatedBy as createdBy,
            mg.CreatedDate as createdAt,
            mg.IsActive as isActive
          FROM tblMedicationGroups mg
          WHERE mg.GroupID = ?
        `, [groupId]);

        // Get drugs for the group
        const groupDrugs = await allQuery(`
          SELECT 
            d.DrugID as drugId,
            d.DrugName as drugName,
            d.active_ingredient as activeIngredient,
            d.InternationalCode as internationalCode,
            d.requires_expiry_date as requiresExpiryDate,
            COALESCE(ui.InstructionText, 'Take as directed') as instruction,
            mgi.DefaultQuantity as defaultQuantity,
            mgi.DisplayOrder as displayOrder,
            mgi.GroupItemID as groupItemId
          FROM tblMedicationGroupItems mgi
          INNER JOIN tblDrugs d ON mgi.DrugID = d.DrugID
          LEFT JOIN tblUsageInstructions ui ON d.DrugName = ui.DrugName
          WHERE mgi.GroupID = ?
          ORDER BY mgi.DisplayOrder, d.DrugName
        `, [groupId]);

        console.log('✅ MEDICATION GROUP CREATED SUCCESSFULLY!');
        console.log('✅ Group name:', groupName);
        console.log('✅ Group ID:', groupId);
        console.log('✅ Total drugs added:', groupDrugs.length);
        console.log('🆕 ========== CREATE MEDICATION GROUP END ==========\n');

        res.json({
          success: true,
          message: 'Medication group created successfully',
          group: {
            ...newGroup,
            drugs: groupDrugs,
            drugCount: groupDrugs.length
          }
        });
      } catch (error) {
        console.error('❌ Error in group creation transaction:', error);
        throw error;
      }
    });
  } catch (error) {
    console.error('\n❌ ========== CREATE MEDICATION GROUP ERROR ==========');
    console.error('❌ Error message:', error.message);
    console.error('❌ Error code:', error.code);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ Request body that caused error:', req.body);
    console.error('❌ ====================================================\n');

    let errorMessage = 'Error creating medication group';
    if (error.message.includes('UNIQUE constraint failed')) {
      errorMessage = 'Group name already exists';
    } else if (error.message.includes('NOT NULL constraint failed')) {
      errorMessage = 'Missing required group information';
    } else if (error.message.includes('no such table')) {
      errorMessage = 'Database table not found. Please restart the server.';
    }

    res.status(500).json({
      success: false,
      message: errorMessage,
      error: error.message,
      errorCode: error.code,
      debugInfo: {
        requestBody: req.body,
        timestamp: new Date().toISOString()
      }
    });
  }
});

// Update medication group - ENHANCED to preserve existing drugs
app.put('/medication-groups/:groupId', async (req, res) => {
  try {
    console.log('\n📝 ========== UPDATE MEDICATION GROUP START ==========');
    const { groupId } = req.params;
    const groupIdNum = parseInt(groupId);

    console.log('📝 Updating group ID:', groupIdNum);
    console.log('📝 Request body:', req.body);

    // FLEXIBLE FIELD EXTRACTION
    const groupName = req.body.groupName || req.body.GroupName || req.body.name;
    const description = req.body.description || req.body.Description;
    const drugs = req.body.drugs || req.body.Drugs || req.body.medications || [];

    console.log('📝 Extracted fields:');
    console.log('📝   groupName:', groupName);
    console.log('📝   description:', description);
    console.log('📝   drugs count:', Array.isArray(drugs) ? drugs.length : 'Not an array');
    console.log('📝   drugs array:', JSON.stringify(drugs, null, 2));

    if (!groupName) {
      console.log('❌ MISSING GROUP NAME!');
      return res.status(400).json({
        success: false,
        message: 'Group name is required'
      });
    }

    // Check if group exists
    const existingGroup = await getQuery(
      `SELECT GroupID, GroupName FROM tblMedicationGroups WHERE GroupID = ? AND IsActive = 1`,
      [groupIdNum]
    );

    if (!existingGroup) {
      return res.status(404).json({
        success: false,
        message: 'Medication group not found'
      });
    }

    // Check if new group name conflicts with other groups
    if (groupName !== existingGroup.GroupName) {
      const nameExists = await getQuery(
        `SELECT GroupID FROM tblMedicationGroups WHERE GroupName = ? AND GroupID != ?`,
        [groupName, groupIdNum]
      );

      if (nameExists) {
        console.log('❌ GROUP NAME ALREADY EXISTS!');
        return res.status(400).json({
          success: false,
          message: 'Group name already exists'
        });
      }
    }

    db.serialize(async () => {
      try {
        // Update group info
        console.log('📝 Updating group info...');
        await runQuery(
          `UPDATE tblMedicationGroups 
           SET GroupName = ?, Description = ?
           WHERE GroupID = ?`,
          [groupName, description || '', groupIdNum]
        );

        // Get current drugs in the group
        console.log('📝 Getting current drugs in group...');
        const currentDrugs = await allQuery(`
          SELECT DrugID, DefaultQuantity, DisplayOrder 
          FROM tblMedicationGroupItems 
          WHERE GroupID = ?
          ORDER BY DisplayOrder
        `, [groupIdNum]);

        console.log('📝 Current drugs in group:', currentDrugs);

        // Parse the incoming drugs array
        const incomingDrugIds = new Set();
        const incomingDrugsMap = new Map();

        // Extract drug IDs and their data from the request
        drugs.forEach((drug, index) => {
          const drugId = drug.drugId || drug.DrugID || drug.id;
          if (drugId) {
            incomingDrugIds.add(Number(drugId));
            incomingDrugsMap.set(Number(drugId), {
              drugId: Number(drugId),
              defaultQuantity: drug.defaultQuantity || drug.quantity || 1,
              displayOrder: drug.displayOrder || index
            });
          }
        });

        console.log('📝 Incoming drug IDs:', Array.from(incomingDrugIds));
        console.log('📝 Incoming drugs map size:', incomingDrugsMap.size);

        // Identify drugs to remove (present in current but not in incoming)
        const drugsToRemove = currentDrugs.filter(currentDrug => 
          !incomingDrugIds.has(currentDrug.DrugID)
        );

        // Identify drugs to add (present in incoming but not in current)
        const currentDrugIds = currentDrugs.map(drug => drug.DrugID);
        const drugsToAdd = Array.from(incomingDrugsMap.entries())
          .filter(([drugId, drugData]) => !currentDrugIds.includes(drugId))
          .map(([drugId, drugData]) => drugData);

        // Identify drugs to update (present in both, but might have different quantities/order)
        const drugsToUpdate = Array.from(incomingDrugsMap.entries())
          .filter(([drugId, drugData]) => currentDrugIds.includes(drugId))
          .map(([drugId, drugData]) => ({
            drugId,
            defaultQuantity: drugData.defaultQuantity,
            displayOrder: drugData.displayOrder
          }));

        console.log('📝 Analysis results:');
        console.log('📝   Drugs to remove:', drugsToRemove.length);
        console.log('📝   Drugs to add:', drugsToAdd.length);
        console.log('📝   Drugs to update:', drugsToUpdate.length);

        // Remove drugs that are no longer in the group
        if (drugsToRemove.length > 0) {
          console.log('📝 Removing drugs:', drugsToRemove.map(d => d.DrugID));
          for (const drug of drugsToRemove) {
            await runQuery(
              `DELETE FROM tblMedicationGroupItems 
               WHERE GroupID = ? AND DrugID = ?`,
              [groupIdNum, drug.DrugID]
            );
          }
        }

        // Add new drugs
        if (drugsToAdd.length > 0) {
          console.log('📝 Adding new drugs:', drugsToAdd.map(d => d.drugId));
          for (const drug of drugsToAdd) {
            // Find max display order to add at the end
            const maxOrderResult = await getQuery(
              `SELECT MAX(DisplayOrder) as maxOrder FROM tblMedicationGroupItems WHERE GroupID = ?`,
              [groupIdNum]
            );
            const displayOrder = maxOrderResult.maxOrder !== null ? maxOrderResult.maxOrder + 1 : 0;

            await runQuery(
              `INSERT INTO tblMedicationGroupItems (GroupID, DrugID, DefaultQuantity, DisplayOrder) 
               VALUES (?, ?, ?, ?)`,
              [groupIdNum, drug.drugId, drug.defaultQuantity, displayOrder]
            );
          }
        }

        // Update existing drugs (quantity and order)
        if (drugsToUpdate.length > 0) {
          console.log('📝 Updating existing drugs:', drugsToUpdate.map(d => d.drugId));
          for (const drug of drugsToUpdate) {
            await runQuery(
              `UPDATE tblMedicationGroupItems 
               SET DefaultQuantity = ?, DisplayOrder = ?
               WHERE GroupID = ? AND DrugID = ?`,
              [drug.defaultQuantity, drug.displayOrder, groupIdNum, drug.drugId]
            );
          }
        }

        // Reorder all drugs based on incoming order if provided
        if (drugs.length > 0) {
          console.log('📝 Reordering all drugs based on incoming order...');
          for (let i = 0; i < drugs.length; i++) {
            const drug = drugs[i];
            const drugId = drug.drugId || drug.DrugID || drug.id;
            if (drugId) {
              await runQuery(
                `UPDATE tblMedicationGroupItems 
                 SET DisplayOrder = ?
                 WHERE GroupID = ? AND DrugID = ?`,
                [i, groupIdNum, drugId]
              );
            }
          }
        }

        console.log(`✅ Updated medication group: ${groupName} (ID: ${groupIdNum})`);
        console.log(`✅ Total drugs in group after update: ${incomingDrugIds.size}`);

        // Get updated group details with drugs
        const updatedGroup = await getQuery(`
          SELECT 
            mg.GroupID as groupId,
            mg.GroupName as groupName,
            mg.Description as description,
            mg.CreatedBy as createdBy,
            mg.CreatedDate as createdAt,
            mg.IsActive as isActive
          FROM tblMedicationGroups mg
          WHERE mg.GroupID = ?
        `, [groupIdNum]);

        // Get updated drugs list
        const updatedDrugs = await allQuery(`
          SELECT 
            d.DrugID as drugId,
            d.DrugName as drugName,
            d.active_ingredient as activeIngredient,
            d.InternationalCode as internationalCode,
            d.requires_expiry_date as requiresExpiryDate,
            COALESCE(ui.InstructionText, 'Take as directed') as instruction,
            mgi.DefaultQuantity as defaultQuantity,
            mgi.DisplayOrder as displayOrder,
            mgi.GroupItemID as groupItemId
          FROM tblMedicationGroupItems mgi
          INNER JOIN tblDrugs d ON mgi.DrugID = d.DrugID
          LEFT JOIN tblUsageInstructions ui ON d.DrugName = ui.DrugName
          WHERE mgi.GroupID = ?
          ORDER BY mgi.DisplayOrder, d.DrugName
        `, [groupIdNum]);

        console.log('📝 ========== UPDATE MEDICATION GROUP END ==========\n');

        res.json({
          success: true,
          message: 'Medication group updated successfully',
          group: {
            ...updatedGroup,
            drugs: updatedDrugs,
            drugCount: updatedDrugs.length
          },
          changes: {
            added: drugsToAdd.length,
            removed: drugsToRemove.length,
            updated: drugsToUpdate.length
          }
        });
      } catch (error) {
        console.error('❌ Error in group update transaction:', error);
        throw error;
      }
    });
  } catch (error) {
    console.error('❌ Error updating medication group:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error updating medication group',
      error: error.message
    });
  }
});

// Delete medication group (soft delete - set IsActive = 0)
app.delete('/medication-groups/:groupId', async (req, res) => {
  try {
    const { groupId } = req.params;
    const groupIdNum = parseInt(groupId);

    console.log(`🗑️ Deleting medication group ID: ${groupIdNum}`);

    // Check if group exists
    const existingGroup = await getQuery(
      `SELECT GroupID, GroupName FROM tblMedicationGroups WHERE GroupID = ? AND IsActive = 1`,
      [groupIdNum]
    );

    if (!existingGroup) {
      return res.status(404).json({
        success: false,
        message: 'Medication group not found'
      });
    }

    // Soft delete (set IsActive = 0)
    await runQuery(
      `UPDATE tblMedicationGroups SET IsActive = 0 WHERE GroupID = ?`,
      [groupIdNum]
    );

    console.log(`🗑️ Deleted medication group: "${existingGroup.GroupName}" (ID: ${groupIdNum})`);

    res.json({
      success: true,
      message: 'Medication group deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error deleting medication group:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error deleting medication group',
      error: error.message
    });
  }
});

// Search medication groups
app.get('/medication-groups/search', async (req, res) => {
  try {
    const { search = '' } = req.query;
    const searchTerm = `%${search}%`;

    const groups = await allQuery(`
      SELECT 
        mg.GroupID as groupId,
        mg.GroupName as groupName,
        mg.Description as description,
        mg.CreatedBy as createdBy,
        mg.CreatedDate as createdAt,
        mg.IsActive as isActive,
        (
          SELECT COUNT(*) 
          FROM tblMedicationGroupItems mgi 
          WHERE mgi.GroupID = mg.GroupID
        ) as drugCount
      FROM tblMedicationGroups mg
      WHERE mg.IsActive = 1 
        AND (mg.GroupName LIKE ? OR mg.Description LIKE ?)
      ORDER BY mg.GroupName
    `, [searchTerm, searchTerm]);

    res.json({
      success: true,
      groups: groups,
      total: groups.length
    });
  } catch (error) {
    console.error('❌ Error searching medication groups:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error searching medication groups',
      error: error.message
    });
  }
});

// Add drug to existing medication group
app.post('/medication-groups/:groupId/drugs', async (req, res) => {
  try {
    console.log('\n➕ ========== ADD DRUG TO GROUP START ==========');
    const { groupId } = req.params;
    const groupIdNum = parseInt(groupId);

    console.log('➕ Adding drug to group ID:', groupIdNum);
    console.log('➕ Request body:', req.body);

    const drugId = req.body.drugId || req.body.DrugID || req.body.id;
    const defaultQuantity = req.body.defaultQuantity || req.body.quantity || 1;

    if (!drugId) {
      console.log('❌ MISSING DRUG ID!');
      return res.status(400).json({
        success: false,
        message: 'Drug ID is required'
      });
    }

    const drugIdNum = parseInt(drugId);

    // Check if group exists
    const group = await getQuery(
      `SELECT GroupID, GroupName FROM tblMedicationGroups WHERE GroupID = ? AND IsActive = 1`,
      [groupIdNum]
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Medication group not found'
      });
    }

    // Check if drug exists
    const drug = await getQuery(
      `SELECT DrugID, DrugName FROM tblDrugs WHERE DrugID = ?`,
      [drugIdNum]
    );

    if (!drug) {
      return res.status(404).json({
        success: false,
        message: 'Drug not found'
      });
    }

    // Check if drug is already in the group
    const existingGroupItem = await getQuery(
      `SELECT GroupItemID FROM tblMedicationGroupItems 
       WHERE GroupID = ? AND DrugID = ?`,
      [groupIdNum, drugIdNum]
    );

    if (existingGroupItem) {
      console.log('⚠️ Drug already exists in group, updating quantity...');
      // Update existing drug quantity
      await runQuery(
        `UPDATE tblMedicationGroupItems 
         SET DefaultQuantity = ?
         WHERE GroupID = ? AND DrugID = ?`,
        [defaultQuantity, groupIdNum, drugIdNum]
      );
    } else {
      // Add new drug to group
      // Get next display order
      const maxOrderResult = await getQuery(
        `SELECT MAX(DisplayOrder) as maxOrder FROM tblMedicationGroupItems WHERE GroupID = ?`,
        [groupIdNum]
      );
      const displayOrder = maxOrderResult.maxOrder !== null ? maxOrderResult.maxOrder + 1 : 0;

      await runQuery(
        `INSERT INTO tblMedicationGroupItems (GroupID, DrugID, DefaultQuantity, DisplayOrder) 
         VALUES (?, ?, ?, ?)`,
        [groupIdNum, drugIdNum, defaultQuantity, displayOrder]
      );
    }

    // Get the added drug with full details
    const addedDrug = await getQuery(`
      SELECT 
        d.DrugID as drugId,
        d.DrugName as drugName,
        d.active_ingredient as activeIngredient,
        d.InternationalCode as internationalCode,
        d.requires_expiry_date as requiresExpiryDate,
        COALESCE(ui.InstructionText, 'Take as directed') as instruction,
        mgi.DefaultQuantity as defaultQuantity,
        mgi.DisplayOrder as displayOrder,
        mgi.GroupItemID as groupItemId
      FROM tblMedicationGroupItems mgi
      INNER JOIN tblDrugs d ON mgi.DrugID = d.DrugID
      LEFT JOIN tblUsageInstructions ui ON d.DrugName = ui.DrugName
      WHERE mgi.GroupID = ? AND mgi.DrugID = ?
    `, [groupIdNum, drugIdNum]);

    console.log(`✅ Added drug "${drug.DrugName}" to group "${group.GroupName}"`);
    console.log('➕ ========== ADD DRUG TO GROUP END ==========\n');

    res.json({
      success: true,
      message: 'Drug added to group successfully',
      drug: addedDrug
    });
  } catch (error) {
    console.error('❌ Error adding drug to group:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error adding drug to group',
      error: error.message
    });
  }
});

// Remove drug from medication group
app.delete('/medication-groups/:groupId/drugs/:drugId', async (req, res) => {
  try {
    const { groupId, drugId } = req.params;
    const groupIdNum = parseInt(groupId);
    const drugIdNum = parseInt(drugId);

    console.log(`🗑️ Removing drug ${drugIdNum} from group ${groupIdNum}`);

    // Check if group exists
    const group = await getQuery(
      `SELECT GroupID, GroupName FROM tblMedicationGroups WHERE GroupID = ? AND IsActive = 1`,
      [groupIdNum]
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Medication group not found'
      });
    }

    // Check if drug exists in group
    const groupItem = await getQuery(
      `SELECT mgi.GroupItemID, d.DrugName 
       FROM tblMedicationGroupItems mgi
       INNER JOIN tblDrugs d ON mgi.DrugID = d.DrugID
       WHERE mgi.GroupID = ? AND mgi.DrugID = ?`,
      [groupIdNum, drugIdNum]
    );

    if (!groupItem) {
      return res.status(404).json({
        success: false,
        message: 'Drug not found in this group'
      });
    }

    // Remove drug from group
    await runQuery(
      `DELETE FROM tblMedicationGroupItems 
       WHERE GroupID = ? AND DrugID = ?`,
      [groupIdNum, drugIdNum]
    );

    console.log(`🗑️ Removed drug "${groupItem.DrugName}" from group "${group.GroupName}"`);

    res.json({
      success: true,
      message: 'Drug removed from group successfully',
      removedDrug: {
        drugId: drugIdNum,
        drugName: groupItem.DrugName
      }
    });
  } catch (error) {
    console.error('❌ Error removing drug from group:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error removing drug from group',
      error: error.message
    });
  }
});

// ==================== PATIENTS ENDPOINTS ====================

// Search patient
app.get('/patients/search', async (req, res) => {
  try {
    const { patientId, year } = req.query;

    if (!patientId || !year) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID and Year are required'
      });
    }

    const numericPatientId = Number(patientId);
    const numericYear = Number(year);

    const patient = await getQuery(
      `SELECT * FROM tblPatients WHERE PatientID = ? AND Year = ?`,
      [numericPatientId, numericYear]
    );

    if (patient) {
      res.json({
        success: true,
        patient: {
          ...patient,
          fullId: `${patient.PatientID}/${patient.Year}`
        }
      });
    } else {
      res.json({
        success: false,
        message: 'Patient not found'
      });
    }
  } catch (error) {
    console.error('❌ Error searching patient:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error searching patient',
      error: error.message
    });
  }
});

// Get all patients (with pagination and search)
app.get('/patients', async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '' } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    let query = `SELECT * FROM tblPatients`;
    let countQuery = `SELECT COUNT(*) as total FROM tblPatients`;
    const params = [];
    const countParams = [];

    if (search) {
      const searchTerm = `%${search}%`;
      query += ` WHERE PatientName LIKE ? OR PatientID LIKE ? OR NationalID LIKE ?`;
      countQuery += ` WHERE PatientName LIKE ? OR PatientID LIKE ? OR NationalID LIKE ?`;
      params.push(searchTerm, searchTerm, searchTerm);
      countParams.push(searchTerm, searchTerm, searchTerm);
    }

    query += ` ORDER BY PatientName LIMIT ? OFFSET ?`;
    params.push(limitNum, offset);

    const [patients, countResult] = await Promise.all([
      allQuery(query, params),
      getQuery(countQuery, countParams)
    ]);

    const total = countResult ? countResult.total : 0;

    res.json({
      patients: patients,
      total: total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum)
    });
  } catch (error) {
    console.error('❌ Error getting patients:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error loading patients',
      error: error.message
    });
  }
});

// Add new patient - UPDATED without CreatedDate column
app.post('/patients', async (req, res) => {
  try {
    console.log('\n👨‍⚕️ ========== ADD PATIENT START ==========');
    console.log('👨‍⚕️ Request body received:', req.body);
    console.log('👨‍⚕️ Body type:', typeof req.body);
    console.log('👨‍⚕️ Body keys:', Object.keys(req.body || {}));

    // FLEXIBLE FIELD EXTRACTION - accepts multiple field name formats
    const patientId = req.body.patientId || req.body.PatientID || req.body.patientID || req.body.id;
    const year = req.body.year || req.body.Year || req.body.patientYear;
    const patientName = req.body.patientName || req.body.PatientName || req.body.name || req.body.fullName;
    const dateOfBirth = req.body.dateOfBirth || req.body.DateOfBirth || req.body.dob || req.body.birthDate || req.body.nationalID;

    console.log('👨‍⚕️ Extracted fields after processing:');
    console.log('👨‍⚕️   patientId:', patientId, '(type:', typeof patientId, ')');
    console.log('👨‍⚕️   year:', year, '(type:', typeof year, ')');
    console.log('👨‍⚕️   patientName:', patientName, '(type:', typeof patientName, ')');
    console.log('👨‍⚕️   dateOfBirth:', dateOfBirth, '(type:', typeof dateOfBirth, ')');

    // Check for existence with detailed logging
    console.log('👨‍⚕️ Field existence check:');
    console.log('👨‍⚕️   Has patientId?', !!patientId, '(value:', patientId, ')');
    console.log('👨‍⚕️   Has year?', !!year, '(value:', year, ')');
    console.log('👨‍⚕️   Has patientName?', !!patientName, '(value:', patientName, ')');

    if (!patientId || !year || !patientName) {
      console.log('❌ MISSING REQUIRED FIELDS!');
      console.log('❌ Missing patientId?', !patientId);
      console.log('❌ Missing year?', !year);
      console.log('❌ Missing patientName?', !patientName);
      console.log('❌ Full request body was:', req.body);

      return res.status(400).json({
        success: false,
        message: 'Patient ID, Year, and Patient Name are required',
        debugInfo: {
          receivedFields: Object.keys(req.body || {}),
          extractedFields: {
            patientId: patientId,
            year: year,
            patientName: patientName,
            dateOfBirth: dateOfBirth
          },
          missingFields: {
            patientId: !patientId,
            year: !year,
            patientName: !patientName
          },
          fullRequestBody: req.body
        }
      });
    }

    // Convert to numbers for NUMERIC database columns
    const numericPatientId = Number(patientId);
    const numericYear = Number(year);

    // Convert date of birth string to numeric (remove dashes)
    let numericNationalId = null;
    if (dateOfBirth && dateOfBirth.trim() !== '') {
      const cleanedDate = dateOfBirth.replace(/\D/g, '');
      numericNationalId = Number(cleanedDate) || null;
      console.log('👨‍⚕️ Converted dateOfBirth:', dateOfBirth, '-> cleaned:', cleanedDate, '-> numeric:', numericNationalId);
    }

    console.log('👨‍⚕️ Numeric conversions:');
    console.log('👨‍⚕️   patientId:', patientId, '->', numericPatientId, '(isNaN:', isNaN(numericPatientId), ')');
    console.log('👨‍⚕️   year:', year, '->', numericYear, '(isNaN:', isNaN(numericYear), ')');
    console.log('👨‍⚕️   nationalId:', dateOfBirth, '->', numericNationalId);

    // Validate numeric conversions
    if (isNaN(numericPatientId) || isNaN(numericYear)) {
      console.log('❌ INVALID NUMERIC CONVERSION!');
      console.log('❌ patientId isNaN?', isNaN(numericPatientId));
      console.log('❌ year isNaN?', isNaN(numericYear));

      return res.status(400).json({
        success: false,
        message: 'Patient ID and Year must be valid numbers',
        debugInfo: {
          originalValues: { patientId, year },
          numericValues: { numericPatientId, numericYear },
          conversionValid: {
            patientId: !isNaN(numericPatientId),
            year: !isNaN(numericYear)
          }
        }
      });
    }

    // Check if patient already exists
    console.log('👨‍⚕️ Checking if patient exists...');
    const existingPatient = await getQuery(
      `SELECT * FROM tblPatients WHERE PatientID = ? AND Year = ?`,
      [numericPatientId, numericYear]
    );

    if (existingPatient) {
      console.log('❌ PATIENT ALREADY EXISTS!');
      console.log('❌ Existing patient:', existingPatient);

      return res.status(400).json({
        success: false,
        message: 'Patient already exists',
        existingPatient: existingPatient
      });
    }

    // Insert new patient WITHOUT CreatedDate column
    console.log('👨‍⚕️ Inserting new patient into database...');
    const result = await runQuery(
      `INSERT INTO tblPatients (PatientID, Year, PatientName, NationalID) 
       VALUES (?, ?, ?, ?)`,
      [numericPatientId, numericYear, patientName, numericNationalId]
    );

    console.log('✅ PATIENT ADDED SUCCESSFULLY!');
    console.log('✅ Insert result:', result);
    console.log('✅ New patient ID:', numericPatientId, '/', numericYear);
    console.log('✅ Patient name:', patientName);
    console.log('👨‍⚕️ ========== ADD PATIENT END ==========\n');

    // Get the newly inserted patient to return
    const newPatient = await getQuery(
      `SELECT * FROM tblPatients WHERE PatientID = ? AND Year = ?`,
      [numericPatientId, numericYear]
    );

    res.json({
      success: true,
      message: 'Patient added successfully',
      patient: newPatient,
      debugInfo: {
        insertId: result.id,
        rowsAffected: result.changes
      }
    });
  } catch (error) {
    console.error('\n❌ ========== ADD PATIENT ERROR ==========');
    console.error('❌ Error message:', error.message);
    console.error('❌ Error code:', error.code);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ Request body that caused error:', req.body);
    console.error('❌ ========================================\n');

    let errorMessage = 'Error adding patient to database';
    if (error.message.includes('UNIQUE constraint failed')) {
      errorMessage = 'Patient with this ID and Year already exists';
    } else if (error.message.includes('NOT NULL constraint failed')) {
      errorMessage = 'Missing required patient information';
    } else if (error.message.includes('no such table')) {
      errorMessage = 'Database table not found. Please restart the server.';
    } else if (error.message.includes('SQLITE_ERROR')) {
      errorMessage = 'Database error: ' + error.message;
    }

    res.status(500).json({
      success: false,
      message: errorMessage,
      error: error.message,
      errorCode: error.code,
      debugInfo: {
        requestBody: req.body,
        timestamp: new Date().toISOString()
      }
    });
  }
});

// Update patient - FIXED with type conversion
app.put('/patients/:patientId/:year', async (req, res) => {
  try {
    const { patientId, year } = req.params;
    console.log('📝 Updating patient params:', { patientId, year });
    console.log('📝 Updating patient body:', req.body);

    // Flexible field extraction for PUT as well
    const patientName = req.body.patientName || req.body.PatientName || req.body.name || req.body.fullName;
    const dateOfBirth = req.body.dateOfBirth || req.body.DateOfBirth || req.body.dob || req.body.birthDate || req.body.nationalID;

    console.log('📝 Extracted fields:', {
      patientName,
      dateOfBirth,
      'has patientName': !!patientName
    });

    if (!patientName) {
      console.log('❌ Missing patientName in update');
      return res.status(400).json({
        success: false,
        message: 'Patient Name is required',
        receivedFields: Object.keys(req.body)
      });
    }

    // Convert string params to numbers
    const numericPatientId = Number(patientId);
    const numericYear = Number(year);

    // Convert date of birth string to numeric
    let numericNationalId = null;
    if (dateOfBirth && dateOfBirth.trim() !== '') {
      const cleanedDate = dateOfBirth.replace(/\D/g, '');
      numericNationalId = Number(cleanedDate) || null;
    }

    // Validate numeric conversions
    if (isNaN(numericPatientId) || isNaN(numericYear)) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID and Year must be valid numbers'
      });
    }

    // Check if patient exists
    const existingPatient = await getQuery(
      `SELECT * FROM tblPatients WHERE PatientID = ? AND Year = ?`,
      [numericPatientId, numericYear]
    );

    if (!existingPatient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    // Update patient with NUMERIC values
    await runQuery(
      `UPDATE tblPatients 
       SET PatientName = ?, NationalID = ?
       WHERE PatientID = ? AND Year = ?`,
      [patientName, numericNationalId, numericPatientId, numericYear]
    );

    console.log(`✅ Updated patient: ${patientName} (ID: ${numericPatientId}/${numericYear})`);

    res.json({
      success: true,
      message: 'Patient updated successfully',
      patient: {
        PatientID: numericPatientId,
        Year: numericYear,
        PatientName: patientName,
        NationalID: numericNationalId
      }
    });
  } catch (error) {
    console.error('❌ Error updating patient:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error updating patient',
      error: error.message
    });
  }
});

// Delete patient - FIXED with type conversion
app.delete('/patients/:patientId/:year', async (req, res) => {
  try {
    const { patientId, year } = req.params;

    // Convert string params to numbers
    const numericPatientId = Number(patientId);
    const numericYear = Number(year);

    if (isNaN(numericPatientId) || isNaN(numericYear)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Patient ID or Year format'
      });
    }

    // Check if patient exists
    const existingPatient = await getQuery(
      `SELECT * FROM tblPatients WHERE PatientID = ? AND Year = ?`,
      [numericPatientId, numericYear]
    );

    if (!existingPatient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    // Delete patient
    await runQuery(
      `DELETE FROM tblPatients WHERE PatientID = ? AND Year = ?`,
      [numericPatientId, numericYear]
    );

    console.log(`🗑️ Deleted patient: ${existingPatient.PatientName} (ID: ${numericPatientId}/${numericYear})`);

    res.json({
      success: true,
      message: 'Patient deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error deleting patient:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error deleting patient',
      error: error.message
    });
  }
});

// ==================== ADMIN ENDPOINTS ====================

// Get all users
app.get('/admin/users', async (req, res) => {
  try {
    const users = await allQuery(`
      SELECT UserID, UserName, FullName, AccessLevel, IsActive, LastLogin, CreatedDate
      FROM tblUsers
      ORDER BY UserName
    `);

    res.json(users);
  } catch (error) {
    console.error('❌ Error getting users:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error loading users',
      error: error.message
    });
  }
});

// Add new user
app.post('/admin/users', async (req, res) => {
  try {
    const { username, password, fullName, accessLevel, isActive } = req.body;

    if (!username || !password || !fullName) {
      return res.status(400).json({
        success: false,
        message: 'Username, Password, and Full Name are required'
      });
    }

    // Check if username already exists
    const existingUser = await getQuery(
      `SELECT UserID FROM tblUsers WHERE UserName = ?`,
      [username]
    );

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username already exists'
      });
    }

    // Insert new user
    const result = await runQuery(
      `INSERT INTO tblUsers (UserName, Password, FullName, AccessLevel, IsActive) 
       VALUES (?, ?, ?, ?, ?)`,
      [username, password, fullName, accessLevel || 'User', isActive !== false ? 1 : 0]
    );

    // Get the created user
    const newUser = await getQuery(
      `SELECT UserID, UserName, FullName, AccessLevel, IsActive, CreatedDate
       FROM tblUsers WHERE UserID = ?`,
      [result.id]
    );

    console.log(`✅ Added new user: ${fullName} (${username})`);

    res.json({
      success: true,
      message: 'User added successfully',
      user: newUser
    });
  } catch (error) {
    console.error('❌ Error adding user:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error adding user',
      error: error.message
    });
  }
});

// Update user
app.put('/admin/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const userIdNum = parseInt(userId);
    const { username, fullName, accessLevel, isActive, password } = req.body;

    // Check if user exists
    const existingUser = await getQuery(
      `SELECT * FROM tblUsers WHERE UserID = ?`,
      [userIdNum]
    );

    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if new username conflicts with existing users
    if (username && username !== existingUser.UserName) {
      const usernameExists = await getQuery(
        `SELECT UserID FROM tblUsers WHERE UserName = ? AND UserID != ?`,
        [username, userIdNum]
      );

      if (usernameExists) {
        return res.status(400).json({
          success: false,
          message: 'Username already exists'
        });
      }
    }

    // Build update query
    let updateFields = [];
    let updateParams = [];

    if (username) {
      updateFields.push('UserName = ?');
      updateParams.push(username);
    }

    if (fullName) {
      updateFields.push('FullName = ?');
      updateParams.push(fullName);
    }

    if (accessLevel) {
      updateFields.push('AccessLevel = ?');
      updateParams.push(accessLevel);
    }

    if (isActive !== undefined) {
      updateFields.push('IsActive = ?');
      updateParams.push(isActive ? 1 : 0);
    }

    if (password) {
      updateFields.push('Password = ?');
      updateParams.push(password);
    }

    updateParams.push(userIdNum);

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    const updateQuery = `UPDATE tblUsers SET ${updateFields.join(', ')} WHERE UserID = ?`;

    await runQuery(updateQuery, updateParams);

    // Get updated user
    const updatedUser = await getQuery(
      `SELECT UserID, UserName, FullName, AccessLevel, IsActive, CreatedDate
       FROM tblUsers WHERE UserID = ?`,
      [userIdNum]
    );

    console.log(`✅ Updated user: ${updatedUser.FullName} (ID: ${userIdNum})`);

    res.json({
      success: true,
      message: 'User updated successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('❌ Error updating user:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error updating user',
      error: error.message
    });
  }
});

// Delete user
app.delete('/admin/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const userIdNum = parseInt(userId);

    // Prevent deleting user ID 1 (main admin)
    if (userIdNum === 1) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete the main administrator'
      });
    }

    // Check if user exists
    const existingUser = await getQuery(
      `SELECT * FROM tblUsers WHERE UserID = ?`,
      [userIdNum]
    );

    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Set user as inactive instead of deleting
    await runQuery(
      `UPDATE tblUsers SET IsActive = 0 WHERE UserID = ?`,
      [userIdNum]
    );

    console.log(`🗑️ Deactivated user: ${existingUser.FullName} (${existingUser.UserName})`);

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error deleting user:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error deleting user',
      error: error.message
    });
  }
});

// Get admin statistics
app.get('/admin/statistics', async (req, res) => {
  try {
    const [usersCount, drugsCount, patientsCount, groupsCount] = await Promise.all([
      getQuery(`SELECT COUNT(*) as count FROM tblUsers WHERE IsActive = 1`),
      getQuery(`SELECT COUNT(*) as count FROM tblDrugs`),
      getQuery(`SELECT COUNT(*) as count FROM tblPatients`),
      getQuery(`SELECT COUNT(*) as count FROM tblMedicationGroups WHERE IsActive = 1`)
    ]);

    const statistics = {
      totalUsers: usersCount.count,
      totalMedications: drugsCount.count,
      totalPatients: patientsCount.count,
      totalMedicationGroups: groupsCount.count,
      systemStatus: 'Online',
      lastUpdated: new Date().toISOString()
    };

    res.json(statistics);
  } catch (error) {
    console.error('❌ Error getting statistics:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error loading statistics',
      error: error.message
    });
  }
});

// Save audit log (for printed labels)
app.post('/audit/print', async (req, res) => {
  try {
    const { patientId, patientYear, patientName, drugName, instructionText, printedBy, expiryDate } = req.body;

    await runQuery(
      `INSERT INTO tblPrintedLabelsAudit 
       (PatientID, PatientYear, PatientName, DrugName, InstructionText, PrintedBy, ExpiryDate)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [patientId, patientYear, patientName, drugName, instructionText, printedBy, expiryDate || null]
    );

    console.log(`📝 Audit log saved for patient: ${patientName}`);

    res.json({
      success: true,
      message: 'Print audit logged successfully'
    });
  } catch (error) {
    console.error('❌ Error saving audit log:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error saving audit log',
      error: error.message
    });
  }
});

// Get audit logs
app.get('/audit/logs', async (req, res) => {
  try {
    const { limit = 100 } = req.query;
    const limitNum = parseInt(limit);

    const logs = await allQuery(`
      SELECT * FROM tblPrintedLabelsAudit 
      ORDER BY PrintDateTime DESC 
      LIMIT ?
    `, [limitNum]);

    res.json({
      logs: logs,
      total: logs.length
    });
  } catch (error) {
    console.error('❌ Error getting audit logs:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error loading audit logs',
      error: error.message
    });
  }
});

// ==================== SYSTEM ENDPOINTS ====================

// Health check
app.get('/health', async (req, res) => {
  try {
    const [usersCount, drugsCount, patientsCount, groupsCount] = await Promise.all([
      getQuery(`SELECT COUNT(*) as count FROM tblUsers WHERE IsActive = 1`),
      getQuery(`SELECT COUNT(*) as count FROM tblDrugs`),
      getQuery(`SELECT COUNT(*) as count FROM tblPatients`),
      getQuery(`SELECT COUNT(*) as count FROM tblMedicationGroups WHERE IsActive = 1`)
    ]);

    res.json({ 
      status: 'OK', 
      message: 'Backend server is running with SQLite database',
      timestamp: new Date().toISOString(),
      database: 'medications.db',
      dataCounts: {
        users: usersCount.count,
        medications: drugsCount.count,
        patients: patientsCount.count,
        medicationGroups: groupsCount.count
      }
    });
  } catch (error) {
    console.error('❌ Health check error:', error);
    res.status(500).json({
      status: 'ERROR',
      message: 'Database error',
      error: error.message
    });
  }
});

// Test endpoint to see what's being sent
app.post('/test-patient', async (req, res) => {
  console.log('\n🧪 ========== TEST ENDPOINT ==========');
  console.log('🧪 Full request:', {
    method: req.method,
    url: req.url,
    headers: req.headers,
    body: req.body,
    bodyType: typeof req.body,
    bodyKeys: Object.keys(req.body || {})
  });
  console.log('🧪 ===================================\n');

  res.json({
    success: true,
    message: 'Test endpoint received data',
    receivedData: req.body,
    debugInfo: {
      headers: req.headers,
      contentType: req.headers['content-type'],
      bodyLength: JSON.stringify(req.body).length
    }
  });
});

// ==================== ERROR HANDLING ====================

// 404 handler
app.use((req, res) => {
  console.log(`❌ 404 - Route not found: ${req.method} ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('\n🔥 ========== UNHANDLED SERVER ERROR ==========');
  console.error('🔥 Error:', err);
  console.error('🔥 Error message:', err.message);
  console.error('🔥 Error stack:', err.stack);
  console.error('🔥 Request URL:', req.originalUrl);
  console.error('🔥 Request method:', req.method);
  console.error('🔥 Request body:', req.body);
  console.error('🔥 ============================================\n');

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: err.message,
    errorCode: err.code
  });
});

// ==================== SERVER STARTUP ====================

// Close database connection on process exit
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error('❌ Error closing database:', err.message);
    } else {
      console.log('✅ Database connection closed');
    }
    process.exit(0);
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('\n🚀 ========== SERVER STARTUP ==========');
  console.log(`🚀 Backend server running on port ${PORT}`);
  console.log(`🗄️ Connected to SQLite database: medications.db`);
  console.log(`🔐 Admin login: mahmoud_abdelkader / 12345`);
  console.log(`✅ Health check: http://localhost:${PORT}/health`);
  console.log(`🧪 Test endpoint: POST http://localhost:${PORT}/test-patient`);
  console.log(`📊 API Endpoints:`);
  console.log(`   POST   /auth/login`);
  console.log(`   GET    /medication-groups        <-- NEW!`);
  console.log(`   POST   /medication-groups        <-- NEW!`);
  console.log(`   PUT    /medication-groups/:id    <-- NEW!`);
  console.log(`   DELETE /medication-groups/:id    <-- NEW!`);
  console.log(`   GET    /medication-groups/search <-- NEW!`);
  console.log(`   POST   /patients`);
  console.log(`   GET    /medications`);
  console.log(`   GET    /patients`);
  console.log(`   GET    /admin/users`);
  console.log(`   POST   /audit/print`);
  console.log(`   GET    /audit/logs`);
  console.log(`🚀 ==================================\n`);
});