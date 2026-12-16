PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS member_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  age_group TEXT,
  gender TEXT,
  occupation TEXT,
  region TEXT,
  demographics_consent INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_member_profiles_age_group ON member_profiles(age_group);
CREATE INDEX IF NOT EXISTS idx_member_profiles_gender ON member_profiles(gender);
CREATE INDEX IF NOT EXISTS idx_member_profiles_occupation ON member_profiles(occupation);
CREATE INDEX IF NOT EXISTS idx_member_profiles_region ON member_profiles(region);
