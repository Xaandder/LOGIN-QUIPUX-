process.env['NODE_ENV'] = 'test';
process.env['JWT_SECRET'] = 'test-secret-with-at-least-32-characters-1234567890';
delete process.env['DATABASE_URL'];
delete process.env['GOOGLE_CLIENT_ID'];
delete process.env['GOOGLE_CLIENT_SECRET'];
delete process.env['SUPABASE_URL'];
delete process.env['SUPABASE_PUBLISHABLE_KEY'];
