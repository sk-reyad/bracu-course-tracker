const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_DATA } = require('../js/data.js');
const plan = require('../js/degree-plan-data.js');
const catalog = require('../js/catalog.js');
const storage = require('../js/storage.js').createStorageManager({defaultData: DEFAULT_DATA});

test('reviewed CSE titles and hard/soft requirements agree across local sources', () => {
  for (const rows of [DEFAULT_DATA.courses, plan.catalogCourses()]) {
    const course = code => rows.find(row => row.code === code);
    for (const [code, title] of Object.entries({
      CSE320: 'Data Communications', CSE341: 'Microprocessors',
      CSE360: 'Computer Interfacing', CSE400: 'Final Year Design Project',
      CSE461: 'Introduction to Robotics',
    })) assert.equal(course(code).title, title, code);
    for (const [code, requirements] of Object.entries({
      CSE220: [['CSE111', 'CSE230'], []], CSE321: [['CSE221', 'CSE340'], []],
      CSE423: [['CSE221', 'CSE330', 'MAT216'], []], CSE427: [[], ['CSE422']],
      CSE471: [['CSE470'], []],
    })) {
      const row = course(code);
      assert.deepEqual([row.hardPrerequisites, row.softPrerequisites], requirements, code);
    }
    assert.equal(course('CSE400').credits, 4);
  }
});

test('workbook, supplements and global read paths exclude Pharmacy without removing shared courses', async () => {
  const {buildCatalogSeed} = await import('../scripts/catalog-import.mjs');
  const result = buildCatalogSeed({
    units: ['SOP', 'CSE', 'ESS'].map(shortForm => ({shortForm, unit:shortForm})),
    rows: [
      {code:'PHR 101', shortForm:'CSE', title:'Wrong owner'},
      {code:'ECO101', shortForm:'sop', title:'Program listing'},
      {code:'ECO101', shortForm:'ESS', title:'Economics'},
      {code:'CSE461', shortForm:'CSE', title:'Old label'},
    ],
    supplementalCourses:[{code:'PHR207', shortForm:'SOP', title:'Lab'}],
  });
  assert.deepEqual(result.departments.map(d=>d.id), ['CSE','ESS']);
  assert.deepEqual(result.courses.map(c=>c.title), ['Introduction to Robotics','Economics']);
  assert.doesNotMatch(result.sql, /PHR101|PHR207|'SOP'/);
  assert.equal(result.duplicateSourceRowCount, 0);
});

test('new defaults refresh from Central, while legacy personal values keep their ownership', () => {
  const state = storage.createFreshAuthenticatedState({});
  const faculty = state.faculties[0];
  const incoming = {
    departments:[{id:'CSE',name:'Central unit'}],
    courses:[{...state.courses[0],title:'Central title',credits:4}],
    faculties:[{initial:faculty.initial,name:'Central faculty',department:'CSE'}],
  };
  state.semesters = [{courses:[{id:'a',code:state.courses[0].code,status:'completed',facultyId:faculty.id}]}];
  const oldCredits = state.courses[0].credits;
  catalog.mergeGlobalCatalog(state,incoming);
  assert.equal(state.courses[0].title,'Central title');
  assert.equal(state.departments.find(x=>x.id==='CSE').name,'Central unit');
  assert.equal(state.faculties[0].name,'Central faculty');
  assert.equal(state.faculties[0].id,faculty.id);
  assert.equal(state.semesters[0].courses[0].creditsOverride,oldCredits);
  const old = storage.migrateState({courses:[{code:state.courses[0].code,title:'Personal',credits:2}]});
  catalog.mergeGlobalCatalog(old,incoming);
  assert.equal(old.courses[0].title,'Personal');
});

test('distinct IDs survive same-initial restore; edit blocks reused non-blank email', () => {
  const rows = [{id:'one',initial:'ABC',email:'test@example.org',department:'CSE',name:'A'},
    {id:'two',initial:'ABC',email:'',department:'CSE',name:'B'}];
  const state = storage.migrateState({faculties:rows,settings:{facultyCatalogVersion:1}});
  assert.deepEqual(state.faculties.map(x=>x.id), ['one','two']);
  const result = storage.resolveFacultyEdit({faculties:rows,departments:[{id:'CSE'}],
    facultyId:'two',action:'save',draft:{...rows[1],initial:'DEF',email:' TEST@example.org '}});
  assert.match(result.error,/email already exists/i);
});

test('backup rejects ambiguous codes and reused IDs before a restore can drop records', () => {
  assert.throws(() => storage.validateBackupState({courses:[{code:'CSE220'},{code:'cse220'}]}), /duplicate course/i);
  assert.throws(() => storage.validateBackupState({faculties:[{id:'test'},{id:'test'}]}), /duplicate faculty/i);
  assert.equal(storage.validateBackupState({faculties:[{id:'one',initial:'AHO'},{id:'two',initial:'AHO'}]}), true);
});

test('Degree Plan keeps a completed attempt when the shared course becomes zero credit', () => {
  const state = {
    courses:[{code:'CSE220',credits:3,catalogOrigin:'global'}],
    semesters:[{courses:[{id:'old',code:'CSE220',status:'completed',grade:'A',gradePoint:4}]}],
  };
  catalog.mergeGlobalCatalog(state,{courses:[{code:'CSE220',credits:0,category:'non-credit'}]});
  const degree = require('../js/degree-plan.js').calculate(state);
  assert.equal(degree.overall.completed,3);
  assert.equal(degree.overall.gpa,4);
});

test('both readers page beyond 1,000 and discard out-of-scope Central entries', async () => {
  const edge = await import('../supabase/functions/admin-access/catalog-actions.mjs');
  const courses = Array.from({length: 2025}, (_, i) => ({code:'CSE'+(1000+i),department:'CSE'}));
  const tables = {
    catalog_courses: [...courses,{code:'PHR101',department:'SOP'}],
    catalog_departments:[{id:'CSE'},{id:'SOP'}],
    catalog_faculties:[{initial:'ABC',department:'SOP'}],
  };
  let fail = false;
  const client = {from(table) {
    const rows = tables[table];
    return {select(columns, options) {
      assert.equal(options.count, 'exact');
      return {order(key) {
        assert.equal(key, {catalog_courses:'code',catalog_departments:'id',catalog_faculties:'initial'}[table]);
        return {range(from, to) {
          if (fail && from) return {error:new Error('offline')};
          return {data:rows.slice(from, Math.min(from+200, to+1)),count:rows.length,error:null};
        }};
      }};
    }};
  }};
  for (const read of [()=>catalog.fetchGlobalCatalog(client),()=>edge.listCatalog({admin:client})]) {
    fail = false;
    const result = await read();
    assert.deepEqual(result.courses.map(x=>x.code),courses.map(x=>x.code));
    assert.deepEqual(result.departments.map(x=>x.id),['CSE']);
    assert.equal(result.faculties.length,0);
    fail = true;
    await assert.rejects(read);
  }
  assert.throws(()=>edge.normalizeCatalogPayload({kind:'course',code:'PHR101',title:'Lab',department:'CSE',category:'core'}), /Pharmacy/);
});

test('Quick Add resolves only exact unambiguous matches and GPA keeps explicit zero', () => {
  const vm = require('node:vm');
  const read = name => require('node:fs').readFileSync(require.resolve('../js/'+name+'.js'),'utf8');
  const app = read('app');
  const faculties = [{id:'one',initial:'AHON',name:'First'}, {id:'two',initial:'AHO',name:'Second'}];
  const ctx = vm.createContext({state:{faculties}});
  vm.runInContext(app.slice(app.indexOf('function resolveFacultyId('),app.indexOf('function getFacultiesAlphabetically(')),ctx);
  assert.equal(ctx.resolveFacultyId(' aho '),'two');
  assert.equal(ctx.resolveFacultyId('AH'),'');
  faculties.reverse();
  assert.equal(ctx.resolveFacultyId('AHON'),'one');
  faculties.push({id:'three',initial:'AHON',name:'Third'});
  assert.equal(ctx.resolveFacultyId('AHON'),'');
  assert.equal(ctx.resolveFacultyId('AHON — Third'),'three');
  vm.runInContext(read('gpa'),ctx);
  const result = ctx.calculateGpaForAttempts({courses:[{code:'EX101',credits:4}]},
    [{code:'EX101',creditsOverride:0,gradePoint:4}]);
  assert.equal(result.credits,0);
});
