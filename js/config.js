/* Sarhad Siege · online database settings (Supabase).
   The publishable key is meant to be public: what players can do is limited by the database's security rules (see supabase/setup.sql). */
const SUPABASE_URL='https://jrmuxfofqqclridphbmd.supabase.co';
const SUPABASE_KEY='sb_publishable_gKUlWOm7kcuzqgJfY0pukg_Lavz5c9X';
/* usernames become sign-in emails like name@<your project's address>. Supabase only accepts email domains that
   really exist, and this one always does. No email is ever sent ("Confirm email" is off). */
const SUPABASE_EMAIL_DOMAIN=new URL(SUPABASE_URL).host;
