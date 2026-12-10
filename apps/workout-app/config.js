// config.js: where Rep Book finds its online database (task 4.1).
//
// Leave both values empty and the app works exactly like before: everything
// is saved in this browser and the Account card says accounts are off.
//
// To switch accounts on, paste the values from Supabase > Project Settings >
// API (the SAME project as media-log):
//   url:     looks like https://abcdefgh.supabase.co
//   anonKey: the "anon" / "publishable" key
//
// Is it OK to put these in the code? Yes, for these two only. They are made to
// be public: every visitor's browser needs them to talk to Supabase, and the
// Row Level Security rules (supabase/migrations) are what protect the data.
// NEVER paste the "service_role" / "secret" key here or anywhere in this
// repo: that one skips every security rule.
const CLOUD_CONFIG = {
  url: '',
  anonKey: '',
};

if (typeof module !== 'undefined') {
  module.exports = { CLOUD_CONFIG };
}
