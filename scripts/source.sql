-- Run once as the Wakapi database owner after provisioning the private login teams_reader.
ALTER ROLE teams_reader SET default_transaction_read_only = on;
ALTER ROLE teams_reader SET statement_timeout = '10s';
CREATE SCHEMA teams_stats;
CREATE VIEW teams_stats.events AS SELECT id,user_id,time,project,editor,language,category,ai_model,ai_input_tokens,ai_output_tokens,ai_cached_input_tokens,ai_line_changes,human_line_changes FROM public.heartbeats;
GRANT USAGE ON SCHEMA teams_stats TO teams_reader;
GRANT SELECT ON teams_stats.events TO teams_reader;
