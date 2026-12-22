-- Reviewed data repair only. NOT part of migration replay or automatic seeds.
-- Review target and backup first. See docs/catalog-phase-01/REVIEW_DECISIONS.md.
-- Defaults to ROLLBACK. For recovery use restore_mode := true on the reviewed post-state.
-- Restores business fields, not original creation/modification timestamps.
begin;
set local lock_timeout = '5s';
lock table public.catalog_departments, public.catalog_courses, public.catalog_faculties
  in share row exclusive mode;

do $review$
declare
  restore_mode constant boolean := false;
  sop constant jsonb := '{"id":"SOP","name":"School of Pharmacy","color":"green","created_by":null}'::jsonb;
  expected_count integer;
  removed_codes text[];
  actual_count integer;
  review record;
  original_course public.catalog_courses%rowtype;
  target_course public.catalog_courses%rowtype;
begin
  create temporary table reviewed_catalog on commit drop as
  with original as (
    select value as item from jsonb_array_elements('[
      {"code":"CSE220","title":"Data Structures","department":"CSE","category":"program-core","visibility":"curriculum","roadmap_level":4,"roadmap_order":1,"hard_prerequisites":["CSE111"],"soft_prerequisites":[],"source_note":"Official CS program core / Degree Plan","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE320","title":"Data Communication","department":"CSE","category":"program-elective","visibility":"search_only","roadmap_level":null,"roadmap_order":null,"hard_prerequisites":[],"soft_prerequisites":[],"source_note":"Official CS program elective","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE321","title":"Operating Systems","department":"CSE","category":"program-core","visibility":"curriculum","roadmap_level":6,"roadmap_order":1,"hard_prerequisites":["CSE221"],"soft_prerequisites":["CSE340"],"source_note":"Official CS program core / Degree Plan","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE341","title":"Microprocessor","department":"CSE","category":"program-elective","visibility":"search_only","roadmap_level":null,"roadmap_order":null,"hard_prerequisites":[],"soft_prerequisites":["CSE340"],"source_note":"Official CS program elective","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE360","title":"Computer Interface","department":"CSE","category":"program-elective","visibility":"search_only","roadmap_level":null,"roadmap_order":null,"hard_prerequisites":["CSE341"],"soft_prerequisites":[],"source_note":"Official CS program elective","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE400","title":"Final-Year Project / Internship / Thesis","department":"CSE","category":"capstone","visibility":"curriculum","roadmap_level":11,"roadmap_order":2,"hard_prerequisites":[],"soft_prerequisites":[],"source_note":"Official CS program core / Degree Plan","is_roadmap_slot":false,"credits":4,"created_by":null},
      {"code":"CSE423","title":"Computer Graphics","department":"CSE","category":"program-core","visibility":"curriculum","roadmap_level":10,"roadmap_order":3,"hard_prerequisites":["MAT216"],"soft_prerequisites":[],"source_note":"Official CS program core / Degree Plan","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE427","title":"Machine Learning","department":"CSE","category":"program-elective","visibility":"search_only","roadmap_level":null,"roadmap_order":null,"hard_prerequisites":[],"soft_prerequisites":[],"source_note":"Official CS program elective","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE461","title":"Digital System Design","department":"CSE","category":"program-elective","visibility":"search_only","roadmap_level":null,"roadmap_order":null,"hard_prerequisites":["CSE260","CSE341","CSE360"],"soft_prerequisites":[],"source_note":"Official CS program elective","is_roadmap_slot":false,"credits":3,"created_by":null},
      {"code":"CSE471","title":"System Analysis and Design","department":"CSE","category":"program-elective","visibility":"search_only","roadmap_level":null,"roadmap_order":null,"hard_prerequisites":["CSE370"],"soft_prerequisites":[],"source_note":"Official CS program elective","is_roadmap_slot":false,"credits":3,"created_by":null}
    ]'::jsonb)
    union all
    select value || '{"credits":null,"department":"SOP","category":"b-pharm-published-syllabus-list","visibility":"search_only","roadmap_level":null,"roadmap_order":null,"hard_prerequisites":[],"soft_prerequisites":[],"source_note":"BRACU current page labels the detailed outline as syllabus approved in 2016","is_roadmap_slot":false,"created_by":null}'::jsonb
    from jsonb_array_elements('[
      {"code":"PHR101","title":"Inorganic Pharmacy I"},
      {"code":"PHR102","title":"Organic Pharmacy"},
      {"code":"PHR103","title":"Pharmacognosy I"},
      {"code":"PHR104","title":"Inorganic Pharmacy I Lab"},
      {"code":"PHR105","title":"Organic Pharmacy Lab"},
      {"code":"PHR106","title":"Pharmacognosy I Lab"},
      {"code":"PHR107","title":"Inorganic Pharmacy II"},
      {"code":"PHR108","title":"Physical Pharmacy I"},
      {"code":"PHR109","title":"Physiology I"},
      {"code":"PHR110","title":"Pharmaceutical Microbiology I"},
      {"code":"PHR111","title":"Basic Anatomy"},
      {"code":"PHR112","title":"Oral Assessment I"},
      {"code":"PHR113","title":"Inorganic Pharmacy II Lab"},
      {"code":"PHR114","title":"Physical Pharmacy I Lab"},
      {"code":"PHR115","title":"Physiology I Lab"},
      {"code":"PHR116","title":"Pharmaceutical Microbiology I Lab"},
      {"code":"PHR201","title":"Physical Pharmacy II"},
      {"code":"PHR202","title":"Biochemistry and Molecular Biology"},
      {"code":"PHR203","title":"Pharmaceutical Microbiology II"},
      {"code":"PHR204","title":"Physiology II"},
      {"code":"PHR205","title":"Pharmacognosy II"},
      {"code":"PHR206","title":"Physical Pharmacy II Lab"},
      {"code":"PHR209","title":"Pharmacognosy II Lab"},
      {"code":"PHR210","title":"Pharmaceutical Analysis I"},
      {"code":"PHR211","title":"Biostatistics"},
      {"code":"PHR212","title":"Pharmaceutical Technology I"},
      {"code":"PHR213","title":"Pharmacology I"},
      {"code":"PHR214","title":"Pathology"},
      {"code":"PHR215","title":"Oral Assessment II"},
      {"code":"PHR216","title":"Pharmaceutical Analysis I Lab"},
      {"code":"PHR217","title":"Biostatistics Lab"},
      {"code":"PHR218","title":"Pharmaceutical Technology I Lab"},
      {"code":"PHR219","title":"Pharmacology I Lab"},
      {"code":"PHR301","title":"Medicinal Chemistry I"},
      {"code":"PHR302","title":"Pharmacology II"},
      {"code":"PHR303","title":"Pharmaceutical Technology II"},
      {"code":"PHR304","title":"Biopharmaceutics & Pharmacokinetics I"},
      {"code":"PHR305","title":"Pharmaceutical Marketing"},
      {"code":"PHR306","title":"Medicinal Chemistry I Lab"},
      {"code":"PHR307","title":"Pharmacology II Lab"},
      {"code":"PHR308","title":"Pharmaceutical Technology II Lab"},
      {"code":"PHR309","title":"Biopharmaceutics & Pharmacokinetics I Lab"},
      {"code":"PHR310","title":"Pharmaceutical Analysis II"},
      {"code":"PHR311","title":"Medicinal Chemistry II"},
      {"code":"PHR312","title":"Pharmaceutical Engineering"},
      {"code":"PHR313","title":"Biopharmaceutics & Pharmacokinetics II"},
      {"code":"PHR314","title":"Pharmaceutical Management"},
      {"code":"PHR315","title":"Oral Assessment III"},
      {"code":"PHR316","title":"Pharmaceutical Analysis II Lab"},
      {"code":"PHR317","title":"Medicinal Chemistry II Lab"},
      {"code":"PHR318","title":"Biopharmaceutics & Pharmacokinetics II Lab"},
      {"code":"PHR401","title":"Medicinal Chemistry III"},
      {"code":"PHR402","title":"Pharmaceutical Technology III"},
      {"code":"PHR403","title":"Pharmaceutical Biotechnology"},
      {"code":"PHR404","title":"Cosmetology"},
      {"code":"PHR405","title":"Clinical Pharmacy"},
      {"code":"PHR406","title":"Industrial Training"},
      {"code":"PHR407","title":"Medicinal Chemistry III Lab"},
      {"code":"PHR408","title":"Pharmaceutical Technology III Lab"},
      {"code":"PHR409","title":"Cosmetology Lab"},
      {"code":"PHR410","title":"Advanced Pharmaceutical Analysis"},
      {"code":"PHR411","title":"Pharmacology III"},
      {"code":"PHR412","title":"Hospital and Community Pharmacy"},
      {"code":"PHR413","title":"Pharmaceutical Regulatory Affairs"},
      {"code":"PHR414","title":"Thesis or Project"},
      {"code":"PHR415","title":"Oral Assessment IV"},
      {"code":"PHR416","title":"Pharmacology III Lab"}
    ]'::jsonb)
  ), changes as (
    select key, value from jsonb_each('{"CSE220":{"hard_prerequisites":["CSE111","CSE230"],"soft_prerequisites":[]},"CSE320":{"title":"Data Communications"},"CSE321":{"hard_prerequisites":["CSE221","CSE340"],"soft_prerequisites":[]},"CSE341":{"title":"Microprocessors"},"CSE360":{"title":"Computer Interfacing"},"CSE400":{"title":"Final Year Design Project"},"CSE423":{"hard_prerequisites":["CSE221","CSE330","MAT216"],"soft_prerequisites":[]},"CSE427":{"hard_prerequisites":[],"soft_prerequisites":["CSE422"]},"CSE461":{"title":"Introduction to Robotics"},"CSE471":{"hard_prerequisites":["CSE470"],"soft_prerequisites":[]}}'::jsonb)
  )
  select item->>'code' as code, item as prior, item || changes.value as proposed
  from original left join changes on changes.key = item->>'code';

  select array_agg(code order by code) into removed_codes
  from pg_temp.reviewed_catalog where proposed is null and code like 'PHR%' and prior->>'department' = 'SOP';
  if cardinality(removed_codes) is distinct from 67
     or (select count(*) from pg_temp.reviewed_catalog) <> 77
     or (select count(distinct code) from pg_temp.reviewed_catalog where proposed is not null and code like 'CSE%') <> 10
  then raise exception 'Unexpected catalog review scope'; end if;

  if exists (select 1 from public.catalog_faculties where department in ('SOP','PHR'))
     or exists (select 1 from public.catalog_courses
       where hard_prerequisites && removed_codes or soft_prerequisites && removed_codes)
     or exists (select 1 from public.catalog_departments where id = 'PHR')
  then raise exception 'New Pharmacy dependencies or department found; review required'; end if;

  expected_count := case when restore_mode then 0 else 67 end;
  if (select count(*) from public.catalog_courses where code like 'PHR%' or department in ('SOP','PHR')) <> expected_count
     or (select to_jsonb(d) - 'created_at' - 'updated_at' from public.catalog_departments d where id = 'SOP')
        is distinct from (case when restore_mode then null::jsonb else sop end)
  then raise exception 'Unexpected Pharmacy data; review required'; end if;

  if exists (
    select 1 from pg_temp.reviewed_catalog r left join public.catalog_courses c on c.code = r.code
    where (case when c.code is not null then to_jsonb(c) - 'created_at' - 'updated_at' end)
      is distinct from (case when restore_mode then r.proposed else r.prior end)
  ) then raise exception 'Missing or changed catalog record; no updates allowed'; end if;

  if restore_mode then
    insert into public.catalog_departments (id, name, color)
      values (sop->>'id', sop->>'name', sop->>'color');
    for review in select * from pg_temp.reviewed_catalog where proposed is null loop
      original_course := jsonb_populate_record(null::public.catalog_courses, review.prior);
      insert into public.catalog_courses (code, title, department, category, visibility, credits, source_note)
      values (original_course.code, original_course.title, original_course.department,
              original_course.category, original_course.visibility, original_course.credits, original_course.source_note);
    end loop;
  else
    delete from public.catalog_courses where department = 'SOP' and code = any(removed_codes);
    get diagnostics actual_count = row_count;
    if actual_count <> 67 then raise exception 'Unexpected course removal count'; end if;
    delete from public.catalog_departments where id = 'SOP';
    if not found then raise exception 'SOP not removed'; end if;
  end if;

  for review in select * from pg_temp.reviewed_catalog where proposed is not null loop
    target_course := jsonb_populate_record(null::public.catalog_courses,
      case when restore_mode then review.prior else review.proposed end);
    if exists (
      select 1 from unnest(target_course.hard_prerequisites || target_course.soft_prerequisites) as req(code)
      where not exists (select 1 from public.catalog_courses c where c.code = req.code)
    ) then raise exception 'Missing prerequisite for %', review.code; end if;
    update public.catalog_courses
    set title = target_course.title, hard_prerequisites = target_course.hard_prerequisites,
        soft_prerequisites = target_course.soft_prerequisites, updated_at = now()
    where code = review.code;
  end loop;

  if exists (
    select 1 from pg_temp.reviewed_catalog r left join public.catalog_courses c on c.code = r.code
    where (case when c.code is not null then to_jsonb(c) - 'created_at' - 'updated_at' end)
      is distinct from (case when restore_mode then r.prior else r.proposed end)
  ) or (select to_jsonb(d) - 'created_at' - 'updated_at' from public.catalog_departments d where id = 'SOP')
       is distinct from (case when restore_mode then sop else null::jsonb end)
  then raise exception 'Catalog postcondition failed'; end if;
end;
$review$;

rollback;
