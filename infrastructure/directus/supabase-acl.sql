BEGIN;
DO $jumlage_acl$
DECLARE
  item record;
  grantee text;
BEGIN
  IF to_regclass('public.pages') IS NULL OR to_regclass('jumlage_delivery.eligible_translations') IS NULL THEN
    RAISE EXCEPTION 'Install the JUMLAGE schema before applying this ACL';
  END IF;
  FOR item IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname = 'public' AND (left(tablename, 9) = 'directus_' OR tablename IN (
      'pages','institutions','people','committees','work_packages','activities','articles','categories',
      'resources','media','languages','site_settings','contact_information','file_assets','content_translations',
      'articles_translations','resources_translations','media_translations','committee_members','people_work_packages',
      'articles_categories','resources_categories','articles_resources','articles_media','media_gallery_entries'
    ))
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE %I.%I FROM PUBLIC', item.schemaname, item.tablename);
    FOR grantee IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
    LOOP
      EXECUTE format('REVOKE ALL ON TABLE %I.%I FROM %I', item.schemaname, item.tablename, grantee);
      IF has_table_privilege(grantee, format('%I.%I', item.schemaname, item.tablename),
          'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN
        RAISE EXCEPTION 'Unexpected inherited privileges on JUMLAGE table %', item.tablename;
      END IF;
    END LOOP;
  END LOOP;
  FOR grantee IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
  LOOP
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', grantee);
    EXECUTE format('REVOKE ALL ON SCHEMA jumlage_delivery FROM %I', grantee);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA jumlage_delivery FROM %I', grantee);
  END LOOP;
END;
$jumlage_acl$;
COMMIT;
