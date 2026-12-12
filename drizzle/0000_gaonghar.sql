CREATE TABLE members (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK(role IN ('owner','searcher')), password_hash TEXT NOT NULL, salt TEXT NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id), expiry INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE attempts (phone TEXT PRIMARY KEY, since INTEGER NOT NULL, count INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE listings (id INTEGER PRIMARY KEY AUTOINCREMENT, member TEXT NOT NULL REFERENCES members(id), content TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending');
--> statement-breakpoint
CREATE TABLE bookmarks (member TEXT NOT NULL REFERENCES members(id), room INTEGER NOT NULL, PRIMARY KEY(member,room));
--> statement-breakpoint
CREATE TABLE ratings (member TEXT NOT NULL REFERENCES members(id), room INTEGER NOT NULL, stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5), PRIMARY KEY(member,room));
--> statement-breakpoint
CREATE TABLE visits (id TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id), roomId INTEGER NOT NULL, date TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', at INTEGER NOT NULL, UNIQUE(member,roomId,date));
--> statement-breakpoint
CREATE TABLE preferences (member TEXT NOT NULL REFERENCES members(id), name TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(member,name));
--> statement-breakpoint
CREATE TABLE photos (id TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id));
