CREATE TABLE IF NOT EXISTS meal_archive (
  entry_id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  record JSON NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  INDEX (user_id, recorded_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS meal_photos (
  entry_id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  revision CHAR(36) NOT NULL,
  photo MEDIUMBLOB NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS connections (
  requester CHAR(36) NOT NULL,
  recipient CHAR(36) NOT NULL,
  state ENUM('pending','friends','blocked') NOT NULL,
  PRIMARY KEY (requester,recipient),
  FOREIGN KEY (requester) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (recipient) REFERENCES users(id) ON DELETE CASCADE,
  CHECK (requester <> recipient)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS kitchen_shares (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  recipient_id CHAR(36) NOT NULL,
  kind ENUM('recipe','photo','plan','shopping') NOT NULL,
  body JSON NOT NULL,
  plan_id CHAR(36),
  entry_id CHAR(36),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX (owner_id,created_at),
  INDEX (recipient_id,created_at),
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS share_replies (
  id CHAR(36) PRIMARY KEY,
  share_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  body VARCHAR(400) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX (share_id,created_at),
  FOREIGN KEY (share_id) REFERENCES kitchen_shares(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS kitchen_reports (
  id CHAR(36) PRIMARY KEY,
  reporter CHAR(36) NOT NULL,
  subject CHAR(36) NOT NULL,
  reason VARCHAR(400) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reporter) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subject) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS guest_kitchens (
  user_id CHAR(36) PRIMARY KEY,
  expires_at DATETIME NOT NULL,
  INDEX (expires_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS request_limits (
  bucket CHAR(64) PRIMARY KEY,
  attempts INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  INDEX (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recovery_codes (
  user_id CHAR(36) PRIMARY KEY,
  code_hash CHAR(64) NOT NULL UNIQUE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assistant_usage (
  user_id CHAR(36) NOT NULL,
  day DATE NOT NULL,
  model VARCHAR(128) NOT NULL,
  requests INT UNSIGNED NOT NULL DEFAULT 0,
  measured INT UNSIGNED NOT NULL DEFAULT 0,
  input_tokens INT UNSIGNED NOT NULL DEFAULT 0,
  output_tokens INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id,day,model),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assistant_days (
  day DATE NOT NULL,
  simulated BOOLEAN NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day,simulated)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS assistant_totals (
  day DATE NOT NULL,
  simulated BOOLEAN NOT NULL,
  model VARCHAR(128) NOT NULL,
  feature ENUM('swap','bowl') NOT NULL,
  requests INT UNSIGNED NOT NULL DEFAULT 0,
  measured INT UNSIGNED NOT NULL DEFAULT 0,
  input_tokens BIGINT UNSIGNED NOT NULL DEFAULT 0,
  cached_tokens BIGINT UNSIGNED NOT NULL DEFAULT 0,
  output_tokens BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day,simulated,model,feature),
  FOREIGN KEY (day,simulated) REFERENCES assistant_days(day,simulated) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
