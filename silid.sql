SET NAMES utf8mb4;




CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NULL,
  account_type  ENUM('teacher','student') NOT NULL DEFAULT 'student',
  initials      VARCHAR(4)   NULL,
  avatar_url    VARCHAR(255) NULL,
  theme         ENUM('light','dark') NOT NULL DEFAULT 'light',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS user_preferences (
  user_id       INT UNSIGNED NOT NULL,
  email_enabled BOOLEAN NOT NULL DEFAULT 1,
  c_posts       BOOLEAN NOT NULL DEFAULT 1,
  c_mention     BOOLEAN NOT NULL DEFAULT 1,
  c_private     BOOLEAN NOT NULL DEFAULT 1,
  t_posts       BOOLEAN NOT NULL DEFAULT 1,
  t_grades      BOOLEAN NOT NULL DEFAULT 1,
  t_invites     BOOLEAN NOT NULL DEFAULT 1,
  t_due         BOOLEAN NOT NULL DEFAULT 1,
  theme         VARCHAR(20) NULL,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE IF NOT EXISTS classes (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id          INT UNSIGNED NOT NULL,
  name              VARCHAR(150) NOT NULL,
  section           VARCHAR(100) NOT NULL DEFAULT 'No section',
  levels            VARCHAR(100) NULL,
  subject           VARCHAR(100) NULL,
  room              VARCHAR(50)  NULL,
  class_day         VARCHAR(60)  NULL,
  class_time        VARCHAR(60)  NULL,
  description       TEXT NULL,
  join_code         VARCHAR(10)  NOT NULL,
  color             TINYINT UNSIGNED NOT NULL DEFAULT 0,
  stream_permission ENUM('students_post_comment','students_comment','only_teachers')
                    NOT NULL DEFAULT 'students_comment',
  join_enabled      BOOLEAN NOT NULL DEFAULT 1,
  is_archived       BOOLEAN NOT NULL DEFAULT 0,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_classes_join_code (join_code),
  KEY idx_classes_owner (owner_id),
  FULLTEXT KEY ft_classes (name, section, subject),
  CONSTRAINT fk_classes_owner FOREIGN KEY (owner_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS class_members (
  class_id   INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  role       ENUM('teacher','student') NOT NULL,
  status     ENUM('invited','active','removed') NOT NULL DEFAULT 'active',
  is_pinned  BOOLEAN NOT NULL DEFAULT 0,
  is_hidden  BOOLEAN NOT NULL DEFAULT 0,
  is_archived BOOLEAN NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  joined_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (class_id, user_id),
  KEY idx_members_user (user_id, status),
  CONSTRAINT fk_members_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_members_user  FOREIGN KEY (user_id)  REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS class_notification_prefs (
  user_id  INT UNSIGNED NOT NULL,
  class_id INT UNSIGNED NOT NULL,
  enabled  BOOLEAN NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, class_id),
  CONSTRAINT fk_cnp_user  FOREIGN KEY (user_id)  REFERENCES users(id)   ON DELETE CASCADE,
  CONSTRAINT fk_cnp_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE IF NOT EXISTS posts (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id   INT UNSIGNED NOT NULL,
  author_id  INT UNSIGNED NOT NULL,
  body       TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  edited_at  DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_posts_class (class_id, created_at),
  FULLTEXT KEY ft_posts (body),
  CONSTRAINT fk_posts_class  FOREIGN KEY (class_id)  REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_posts_author FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS comments (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  post_id    INT UNSIGNED NOT NULL,
  author_id  INT UNSIGNED NOT NULL,
  body       TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  edited_at  DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_comments_post (post_id, created_at),
  CONSTRAINT fk_comments_post   FOREIGN KEY (post_id)   REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_author FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS comment_reactions (
  comment_id INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  emoji      VARCHAR(16) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (comment_id, user_id, emoji),
  CONSTRAINT fk_react_comment FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE,
  CONSTRAINT fk_react_user    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS post_reactions (
  post_id    INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  emoji      VARCHAR(16) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, user_id, emoji),
  CONSTRAINT fk_preact_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_preact_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE IF NOT EXISTS topics (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id INT UNSIGNED NOT NULL,
  name     VARCHAR(120) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_topics_class (class_id, position),
  CONSTRAINT fk_topics_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS coursework (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id     INT UNSIGNED NOT NULL,
  topic_id     INT UNSIGNED NULL,
  creator_id   INT UNSIGNED NOT NULL,
  type         ENUM('assignment','quiz','question','material') NOT NULL DEFAULT 'assignment',
  title        VARCHAR(200) NOT NULL,
  instructions TEXT NULL,
  max_points   DECIMAL(6,2) NULL,
  due_at       DATETIME NULL,
  status       ENUM('draft','published') NOT NULL DEFAULT 'published',
  reviewed     TINYINT(1) NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_cw_class_due (class_id, due_at),
  FULLTEXT KEY ft_cw (title, instructions),
  CONSTRAINT fk_cw_class   FOREIGN KEY (class_id)   REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_cw_topic   FOREIGN KEY (topic_id)   REFERENCES topics(id)  ON DELETE SET NULL,
  CONSTRAINT fk_cw_creator FOREIGN KEY (creator_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS submissions (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  coursework_id INT UNSIGNED NOT NULL,
  student_id   INT UNSIGNED NOT NULL,
  status       ENUM('assigned','turned_in','returned','reclaimed') NOT NULL DEFAULT 'assigned',
  turned_in_at DATETIME NULL,
  grade        DECIMAL(6,2) NULL,
  returned_at  DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_submission (coursework_id, student_id),
  KEY idx_sub_student (student_id, status),
  CONSTRAINT fk_sub_cw      FOREIGN KEY (coursework_id) REFERENCES coursework(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_student FOREIGN KEY (student_id)    REFERENCES users(id)      ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS todo_checks (
  user_id       INT UNSIGNED NOT NULL,
  coursework_id INT UNSIGNED NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, coursework_id),
  CONSTRAINT fk_todo_user FOREIGN KEY (user_id)       REFERENCES users(id)      ON DELETE CASCADE,
  CONSTRAINT fk_todo_cw   FOREIGN KEY (coursework_id) REFERENCES coursework(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS private_comments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id INT UNSIGNED NOT NULL,
  author_id     INT UNSIGNED NOT NULL,
  body          TEXT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pc_submission (submission_id, created_at),
  CONSTRAINT fk_pc_submission FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_pc_author     FOREIGN KEY (author_id)     REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS coursework_comments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  coursework_id INT UNSIGNED NOT NULL,
  author_id     INT UNSIGNED NOT NULL,
  body          TEXT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_cwc_cw (coursework_id, created_at),
  CONSTRAINT fk_cwc_cw     FOREIGN KEY (coursework_id) REFERENCES coursework(id) ON DELETE CASCADE,
  CONSTRAINT fk_cwc_author FOREIGN KEY (author_id)     REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS attachments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  post_id       INT UNSIGNED NULL,
  coursework_id INT UNSIGNED NULL,
  submission_id INT UNSIGNED NULL,
  kind          ENUM('file','link','youtube','drive') NOT NULL DEFAULT 'file',
  title         VARCHAR(200) NOT NULL,
  url           VARCHAR(500) NOT NULL,
  uploaded_by   INT UNSIGNED NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_att_post       FOREIGN KEY (post_id)       REFERENCES posts(id)       ON DELETE CASCADE,
  CONSTRAINT fk_att_cw         FOREIGN KEY (coursework_id) REFERENCES coursework(id)  ON DELETE CASCADE,
  CONSTRAINT fk_att_submission FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_user       FOREIGN KEY (uploaded_by)   REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE IF NOT EXISTS attendance_sessions (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id     INT UNSIGNED NOT NULL,
  session_date DATE NOT NULL,
  topic        VARCHAR(200) NULL,
  created_by   INT UNSIGNED NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_att_session (class_id, session_date),
  CONSTRAINT fk_attsess_class FOREIGN KEY (class_id)   REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_attsess_user  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS attendance_records (
  session_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  status     ENUM('present','late','absent','excused') NOT NULL DEFAULT 'present',
  PRIMARY KEY (session_id, student_id),
  KEY idx_attrec_student (student_id),
  CONSTRAINT fk_attrec_session FOREIGN KEY (session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_attrec_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE IF NOT EXISTS notifications (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  class_id   INT UNSIGNED NULL,
  type       ENUM('post','comment','mention','private_comment','grade','invite','due') NOT NULL,
  message    VARCHAR(255) NOT NULL,
  link       VARCHAR(255) NULL,
  is_read    BOOLEAN NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_user (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user  FOREIGN KEY (user_id)  REFERENCES users(id)   ON DELETE CASCADE,
  CONSTRAINT fk_notif_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS reports (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id    INT UNSIGNED NOT NULL,
  reporter_id INT UNSIGNED NOT NULL,
  reason      VARCHAR(100) NOT NULL,
  details     TEXT NULL,
  status      ENUM('open','reviewed','dismissed') NOT NULL DEFAULT 'open',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reports_status (status, created_at),
  CONSTRAINT fk_reports_class    FOREIGN KEY (class_id)    REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS email_codes (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email      VARCHAR(190) NOT NULL,
  purpose    ENUM('signup','signin') NOT NULL,
  code_hash  VARCHAR(255) NOT NULL,
  attempts   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_email_codes_lookup (email, purpose)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



ALTER TABLE users MODIFY password_hash VARCHAR(255) NULL;

SET @has_theme = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_preferences' AND COLUMN_NAME = 'theme'
);
SET @sql = IF(@has_theme = 0,
  'ALTER TABLE user_preferences ADD COLUMN theme VARCHAR(20) NULL',
  'SELECT ''user_preferences.theme already exists'' AS info');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_levels = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'classes' AND COLUMN_NAME = 'levels'
);
SET @sql = IF(@has_levels = 0,
  'ALTER TABLE classes ADD COLUMN levels VARCHAR(100) NULL AFTER section',
  'SELECT ''classes.levels already exists'' AS info');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_day = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'classes' AND COLUMN_NAME = 'class_day'
);
SET @sql = IF(@has_day = 0,
  'ALTER TABLE classes ADD COLUMN class_day VARCHAR(60) NULL AFTER room',
  'SELECT ''classes.class_day already exists'' AS info');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_time = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'classes' AND COLUMN_NAME = 'class_time'
);
SET @sql = IF(@has_time = 0,
  'ALTER TABLE classes ADD COLUMN class_time VARCHAR(60) NULL AFTER class_day',
  'SELECT ''classes.class_time already exists'' AS info');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_reviewed = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'coursework' AND COLUMN_NAME = 'reviewed'
);
SET @sql = IF(@has_reviewed = 0,
  'ALTER TABLE coursework ADD COLUMN reviewed TINYINT(1) NOT NULL DEFAULT 0 AFTER status',
  'SELECT ''coursework.reviewed already exists'' AS info');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


SET FOREIGN_KEY_CHECKS = 0;
ALTER TABLE users CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE user_preferences CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE classes CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE class_members CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE class_notification_prefs CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE posts CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE comments CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE comment_reactions CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE post_reactions CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE topics CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE coursework CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE submissions CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE todo_checks CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE private_comments CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE attachments CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE attendance_sessions CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE attendance_records CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE notifications CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE reports CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE email_codes CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
SET FOREIGN_KEY_CHECKS = 1;







DELETE FROM classes
WHERE owner_id IN (SELECT id FROM users WHERE email LIKE '%@silid.test');

DELETE FROM users WHERE email LIKE '%@silid.test';













ALTER TABLE class_members
  MODIFY status ENUM('invited','active','removed','blocked') NOT NULL DEFAULT 'active';

CREATE TABLE IF NOT EXISTS rate_limits (
  k            VARCHAR(120) NOT NULL,
  hits         INT UNSIGNED NOT NULL DEFAULT 0,
  window_start DATETIME NOT NULL,
  PRIMARY KEY (k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
