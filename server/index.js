require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { seedAdmin } = require('./db/database');

const authRoutes = require('./routes/auth');
const backgroundRoutes = require('./routes/background');
const profileRoutes = require('./routes/profile');
const jobMatchRoutes = require('./routes/jobMatch');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors({
  origin: (origin, cb) => {
    // Allow any localhost origin in development
    if (!origin || /^http:\/\/localhost:\d+$/.test(origin)) return cb(null, true);
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/background', backgroundRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/job-match', jobMatchRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

seedAdmin();
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
