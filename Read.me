I used my local pgAdmin, so run the following query on your local pgAdmin and connect the database
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE conversations (
  id SERIAL PRIMARY KEY,
  user_a_id INT REFERENCES users(id),
  user_b_id INT REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX conversations_unique_pair
  ON conversations (LEAST(user_a_id, user_b_id), GREATEST(user_a_id, user_b_id));

CREATE TABLE messages (
  id SERIAL PRIMARY KEY,
  conversation_id INT REFERENCES conversations(id),
  sender_id INT REFERENCES users(id),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  read_at TIMESTAMPTZ
);
.......
run "nodemon index.js" to start the backend
run "npx expo start" to start the frontend
run "ngrok http --url=neutral-wasp-calm.ngrok-free.app 4000" to connect ngrok

Open the app on your mobile using expo