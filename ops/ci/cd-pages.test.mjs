import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { assetTools, deploymentMarker, pagesClient, preflightPages, publishPages, readPages, staticAssets } from './cd-pages.mjs';
import { publicConfiguration } from './artifact-release.mjs';
const environment={GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/master',GITHUB_RUN_ATTEMPT:'1',
  CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_PAGES_PROJECT_NAME:'nodia',CLOUDFLARE_API_TOKEN:'synthetic-only',
  VITE_API_URL:'https://166.0.112.187/api/v1',VITE_GOOGLE_CLIENT_ID:'fixture.apps.googleusercontent.com'};
const metadata={source_sha:'b'.repeat(40),package_tree_sha256:'c'.repeat(64),ci:{run_id:'12',run_attempt:'1'},
  ...publicConfiguration(environment,{event:'push',ref:'refs/heads/master'}),production_eligible:true};
const id='11111111-2222-3333-4444-555555555555';
const deployment=(desired=false,status='success')=>({id,environment:'production',deployment_trigger:{metadata:{branch:'master',
  commit_hash:desired?metadata.source_sha:'d'.repeat(40),commit_message:desired?deploymentMarker(metadata):'historical'}},latest_stage:{name:'deploy',status}});
const project=canonical=>({name:'nodia',subdomain:'nodia-1ge.pages.dev',production_branch:'master',
  source:{type:'github',config:{production_branch:'master',production_deployments_enabled:false,preview_deployment_setting:'none'}},canonical_deployment:canonical});
const response=value=>Response.json({success:true,errors:[],result:value});
const fixture=t=>{const dir=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'nodia-pages-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));fs.writeFileSync(path.join(dir,'index.html'),'fixture');return dir;};
test('static upload hashes use BLAKE3 of base64 bytes and extension; executable Pages inputs are excluded',async t=>{
  const tools=await assetTools();assert.equal(tools.hash(Buffer.alloc(0),'file'), 'af1349b9f5f9a1a6a0404dea36dcc949');
  for(const [extension,expected] of [['png','2082190357cfd3617ccfe04f340c6247'],['txt','1a98fb08af91aca4a7df1764a2c4ddb0'],
    ['html','d96fef225537c9f5e44a3cb27fd0b492'],['js','6be321bef99e758250dac034474ddbb8']])
    assert.equal(tools.hash(Buffer.from('foobar'),'logo.'+extension),expected);
  const dir=fixture(t);const assets=await staticAssets(dir,tools);assert.equal(Object.keys(assets.manifest)[0],'/index.html');
  for(const name of ['_worker.js','_routes.json','wrangler.toml','functions/hello.js']){
    const file=path.join(dir,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'fixture');
    await assert.rejects(staticAssets(dir,tools),/functions_or_config/);fs.rmSync(file);}
});
test('canonical source must agree with its release marker and configuration drift is explicit',async()=>{
  const current=deployment(true);const baseline=await readPages(environment,{request:async()=>response(project(current))});
  assert.equal(baseline.config_changed,false);
  current.deployment_trigger.metadata.commit_hash='d'.repeat(40);
  await assert.rejects(readPages(environment,{request:async()=>response(project(current))}),/marker_source_mismatch/);
});
test('demo mode alone detects configuration drift for Client while preserving the deployed source', async () => {
  const deployed = deployment(true);
  const enable = { ...environment, VITE_DEMO_MODE: 'true' };
  const read = settings => readPages(settings, { request: async () => response(project(deployed)) });
  assert.equal((await read({ ...environment, VITE_DEMO_MODE: 'false' })).config_changed, false);
  const on = await read(enable);
  assert.equal(on.config_changed, true);
  assert.equal(on.source_sha, metadata.source_sha);
  deployed.deployment_trigger.metadata.commit_message = deploymentMarker({ ...metadata,
    ...publicConfiguration(enable, { event: 'push', ref: 'refs/heads/master' }) });
  assert.equal((await read(enable)).config_changed, false);
  assert.equal((await read(environment)).config_changed, true);
  deployed.deployment_trigger.metadata.commit_message = deploymentMarker({ ...metadata,
    public_configuration_sha256: 'e'.repeat(64) });
  assert.equal((await read(environment)).config_changed, true);
});
test('Pages rejects either direction of a demo mode mismatch before making any requests', async () => {
  const enable = { ...environment, VITE_DEMO_MODE: 'true' };
  const enabledArtifact = { ...metadata, ...publicConfiguration(enable, { event: 'push', ref: 'refs/heads/master' }) };
  let calls = 0;
  const request = async () => { calls++; throw new Error('Pages must not receive a request'); };
  for (const settings of [{ environment: enable, metadata }, { environment, metadata: enabledArtifact },
    { environment, metadata: { ...metadata, demo_mode_enabled: true } }]) {
    await assert.rejects(preflightPages({ ...settings, request }), /pages_public_configuration_mismatch/);
    await assert.rejects(publishPages({ ...settings, request }), /pages_public_configuration_mismatch/);
  }
  assert.equal(calls, 0);
});
test('a static deployment sends only approved multipart fields and creates exactly once after uploads',async t=>{
  const dir=fixture(t), calls=[];let canonical=deployment(false);
  const request=async(url,options)=>{
    const resource=url.split('/client/v4')[1];calls.push([resource,options]);
    if(resource.endsWith('/projects/nodia'))return response(project(canonical));
    if(resource.includes('/deployments?')){
      const query=new URL(url).searchParams;
      // The live Pages API rejects page sizes above 25; accepting any query hides that failure.
      if(Number(query.get('per_page'))>25)return Response.json({success:false,errors:[{code:8000000,message:'invalid page size'}]},{status:400});
      assert.equal(query.get('per_page'),'25');assert.equal(query.get('env'),'production');assert.equal(query.get('page'),'1');return response([]);}
    if(resource.endsWith('/upload-token'))return response({jwt:'synthetic-upload-only'});
    // Actual asset API success omits errors; the previous shared fixture invented errors:[] and hid the defect.
    if(resource.endsWith('/check-missing'))return Response.json({success:true,result:JSON.parse(options.body).hashes});
    if(resource.endsWith('/upload')){
      assert.equal(options.headers.Authorization,'Bearer synthetic-upload-only');
      const payload=JSON.parse(options.body);assert.equal(payload.length,1);assert.equal(payload[0].base64,true);
      assert.equal(Buffer.from(payload[0].value,'base64').toString(),'fixture');
      assert.equal(typeof payload[0].metadata.contentType,'string');
      return Response.json({success:true,result:true});}
    if(resource.endsWith('/upsert-hashes'))return new Response(null,{status:204});
    if(resource.endsWith('/deployments')){
      assert.ok(options.body instanceof FormData);assert.deepEqual([...options.body.keys()].sort(),['branch','commit_dirty','commit_hash','commit_message','manifest']);
      assert.equal(options.body.get('branch'),'master');canonical=deployment(true);return response(canonical);}
    throw Error('unexpected synthetic request');
  };
  let gates=0;const result=await publishPages({environment,metadata,directory:dir,allowCreate:true,request,revalidate:async()=>{gates++;}});
  assert.equal(result.status,'complete');assert.equal(gates,2);
  assert.equal(calls.filter(([url,options])=>url.endsWith('/deployments')&&options.method==='POST').length,1);
  assert.ok(calls.every(([,options])=>options.redirect==='error'));
});
test('a lost create response has one attempt and no automatic replay; prior origin or pending marker cannot create',async t=>{
  const dir=fixture(t);let creates=0;
  const request=async(url,options)=>{
    if(url.endsWith('/projects/nodia'))return response(project(deployment(false)));
    if(url.includes('/deployments?'))return response([]);
    if(url.endsWith('/upload-token'))return response({jwt:'fixture'});
    if(url.endsWith('/check-missing'))return response([]);
    if(url.endsWith('/upsert-hashes'))return response(null);
    if(url.endsWith('/deployments')){creates++;throw Error('synthetic lost reply');}
    throw Error('unexpected request');
  };
  await assert.rejects(publishPages({environment,metadata,directory:dir,allowCreate:true,request}),/write_outcome_unknown/);assert.equal(creates,1);
  await assert.rejects(publishPages({environment,metadata,directory:dir,allowCreate:false,request}),/prior_cd_pages/);assert.equal(creates,1);
  await assert.rejects(publishPages({environment,metadata,directory:dir,allowCreate:false,request:async url=>response(url.includes('/deployments?')?[deployment(true,'active')]:project(deployment(false)))}),/existing_pages_deployment_requires_reconciliation/);
});
test('an exact successful marker can only verify without writing or requiring assets',async()=>{
  let calls=0;const result=await publishPages({environment,metadata,allowCreate:false,request:async(_,options)=>{calls++;assert.equal(options.method,'GET');return response(project(deployment(true)));}});
  assert.equal(result.status,'already_current');assert.equal(calls,1);
});

test('an acknowledged deployment can be verified by its exact canonical identity after a status 404, without replay', async t => {
  const scenarios = [
    { name: 'canonical deployment becomes visible', code: 8000009, canonical: deployment(true), polls: 2 },
    { name: 'a different deployment ID stays unconfirmed', code: 8000009, polls: 2,
      canonical: { ...deployment(true), id: '22222222-3333-4444-5555-666666666666' },
      failure: /pages_status_deadline_requires_reconciliation/ },
    { name: 'an unrelated 404 stops immediately', code: 1234, polls: 1,
      failure: /pages_read_failed_deployment_status_http_404_cf_1234/ },
  ];
  for (const scenario of scenarios) await t.test(scenario.name, async scenarioTest => {
    const directory = fixture(scenarioTest);
    const submissions = [];
    let statusReads = 0;
    let waits = 0;
    const request = async (url, { method }) => {
      const resource = new URL(url).pathname;
      if (resource.endsWith('/projects/nodia')) {
        const canonical = statusReads === 2 ? scenario.canonical : deployment(false);
        return response(project(canonical));
      }
      if (resource.endsWith('/deployments') && method === 'GET') return response([]);
      if (resource.endsWith('/upload-token')) return response({ jwt: 'fixture' });
      if (resource.endsWith('/check-missing')) return response([]);
      if (resource.endsWith('/upsert-hashes')) return response(null);
      if (resource.endsWith('/deployments')) {
        submissions.push(method);
        return response(deployment(true, 'active'));
      }
      assert.equal(method, 'GET');
      assert.ok(resource.endsWith('/deployments/' + id));
      statusReads++;
      return Response.json({ success: false, errors: [{ code: scenario.code }] }, { status: 404 });
    };
    const result = publishPages({ environment, metadata, directory, allowCreate: true,
      request, pollLimit: 2, sleep: async () => { waits++; } });
    if (scenario.failure) await assert.rejects(result, scenario.failure);
    else assert.deepEqual(await result, { status: 'complete', source_sha: metadata.source_sha,
      deployment_id: id, deployment_requested: true });
    assert.deepEqual(submissions, ['POST']);
    assert.equal(statusReads, scenario.polls);
    assert.equal(waits, scenario.polls);
  });
});

test('a full history page continues to an existing marker without uploading or creating',async()=>{
  let projects=0;const pages=[];
  const request=async(url,options)=>{
    assert.equal(options.method,'GET');const parsed=new URL(url);
    if(parsed.pathname.endsWith('/projects/nodia'))return response(project(deployment(++projects>1)));
    assert.ok(parsed.pathname.endsWith('/deployments'));
    assert.equal(parsed.searchParams.get('per_page'),'25');assert.equal(parsed.searchParams.get('env'),'production');
    const page=Number(parsed.searchParams.get('page'));pages.push(page);
    if(page===1)return response(Array.from({length:25},()=>deployment(false)));
    assert.equal(page,2);return response([deployment(true)]);
  };
  const result=await publishPages({environment,metadata,allowCreate:false,request});
  assert.equal(result.status,'complete');assert.deepEqual(pages,[1,2]);assert.equal(projects,2);
});

test('duplicate markers and a full bounded history reject before any asset operation',async()=>{
  for(const incomplete of [false,true]){
    let pages=0;
    const request=async(url,options)=>{
      assert.equal(options.method,'GET');
      if(url.endsWith('/projects/nodia'))return response(project(deployment(false)));
      const parsed=new URL(url);assert.ok(parsed.pathname.endsWith('/deployments'));
      assert.equal(parsed.searchParams.get('per_page'),'25');assert.equal(Number(parsed.searchParams.get('page')),++pages);
      return response(incomplete?Array.from({length:25},()=>deployment(false)):[deployment(true),deployment(true)]);
    };
    await assert.rejects(publishPages({environment,metadata,allowCreate:true,request}),
      incomplete?/pages_deployment_history_incomplete/:/ambiguous_pages_deployment_marker/);
    assert.equal(pages,incomplete?80:1);
  }
});

test('API failures identify a fixed operation and HTTP status without exposing remote data or retrying',async()=>{
  const cases=[
    ['/projects/nodia','GET',400,'project'],
    ['/projects/nodia/deployments?env=production&per_page=25&page=1','GET',429,'deployment_history'],
    ['/projects/nodia/upload-token','GET',403,'upload_token'],
    ['/projects/nodia/deployments','POST',503,'deployment_submit'],
    ['/pages/assets/upload','POST',429,'asset_upload'],
  ];
  for(const [suffix,method,status,operation] of cases){
    let calls=0;const {api,projectPath}=pagesClient(environment,async()=>{
      calls++;return Response.json({success:false,errors:[{code:1234,message:`private ${environment.CLOUDFLARE_API_TOKEN} https://private.invalid/secret`}]},{status});
    });
    const resource=suffix.startsWith('/pages/assets/')?suffix:projectPath+suffix.slice('/projects/nodia'.length);
    const prefix=method==='GET'?'pages_read_failed':'pages_write_failed_or_outcome_unknown';
    await assert.rejects(api(resource,{method}),error=>{
      assert.equal(error.message,`${prefix}_${operation}_http_${status}_cf_1234`);
      assert.doesNotMatch(String(error),/private|synthetic-only|https:\/\//);return true;
    });
    assert.equal(calls,1);
  }
});

test('asset acknowledgements accept official null/true and empty 204/205 forms; lookups never accept a missing result',async()=>{
  for(const operation of ['upload','upsert-hashes'])for(const reply of [
    ()=>Response.json({success:true,result:null}),()=>Response.json({success:true,result:true}),
    ()=>new Response(null,{status:204}),()=>new Response(null,{status:205}),
  ]){
    const {api}=pagesClient(environment,async()=>reply());
    assert.equal((await api('/pages/assets/'+operation,{method:'POST',jwt:'synthetic-jwt',body:[]})).success,true);
  }
  for(const reply of [()=>new Response(null,{status:204}),()=>Response.json({success:true})]){
    const {api}=pagesClient(environment,async()=>reply());
    await assert.rejects(api('/pages/assets/check-missing',{method:'POST',jwt:'synthetic-jwt',body:{hashes:[]}}),
      /pages_(response_invalid|result_missing)_asset_check/);
  }
});

test('malformed or rejected success envelopes include safe operation/status/numeric codes without remote secrets',async()=>{
  for(const body of [null,[],{success:false,errors:[{code:10000,message:'private synthetic-token'}]},
    {success:true,errors:[{code:10000,message:'private synthetic-token'}],result:[]},
    {success:true,errors:null,result:[]}]){
    let calls=0;
    const {api}=pagesClient(environment,async()=>{calls++;return Response.json(body);});
    await assert.rejects(api('/pages/assets/check-missing',{method:'POST',jwt:'synthetic-jwt',body:{hashes:[]}}),error=>{
      assert.match(error.message,/pages_response_(invalid|unsuccessful)_asset_check_http_200/);
      assert.doesNotMatch(String(error),/private|synthetic-token/);return true;});
    assert.equal(calls,1);
  }
  const {api}=pagesClient(environment,async()=>new Response('x'.repeat(2*1024*1024+1)));
  await assert.rejects(api('/pages/assets/check-missing',{method:'POST',body:{hashes:[]}}),/pages_response_limit_asset_check/);
});

test('Pages preflight checks real upload protocol before effects, persists only safe counts, and never uploads or submits',async t=>{
  const dir=fixture(t),calls=[];
  // Keep state outside dist so it cannot become a static asset.
  const output=fixture(t),receipt=path.join(output,'preflight.json');
  const request=async(url,options)=>{
    const pathname=new URL(url).pathname;calls.push([pathname,options.method]);
    if(pathname.endsWith('/projects/nodia'))return response(project(deployment(false)));
    if(pathname.endsWith('/deployments'))return response([]);
    if(pathname.endsWith('/upload-token'))return response({jwt:'synthetic-private-jwt'});
    assert.equal(pathname,'/client/v4/pages/assets/check-missing');assert.equal(options.method,'POST');
    return Response.json({success:true,result:JSON.parse(options.body).hashes});
  };
  let gates=0;
  const result=await preflightPages({environment,metadata,directory:dir,allowCreate:true,stateFile:receipt,request,revalidate:async()=>{gates++;}});
  assert.equal(result.status,'preflight_verified');assert.equal(result.total_assets,1);assert.equal(result.missing_assets,1);
  assert.equal(result.asset_check_performed,true);assert.equal(result.deployment_requested,false);assert.equal(result.asset_upload_requested,false);
  assert.equal(gates,2);assert.equal(calls.filter(([,method])=>method==='POST').length,1);
  assert.doesNotMatch(fs.readFileSync(receipt,'utf8'),/synthetic-private-jwt|Authorization/);
});

test('Pages preflight rejects malformed missing hashes, historical uncertainty and baseline drift without asset uploads',async t=>{
  const dir=fixture(t);
  for(const missing of [null,{},['unknown'],['a'.repeat(32),'a'.repeat(32)]]){
    const request=async(url)=>url.endsWith('/projects/nodia')?response(project(deployment(false))):url.includes('/deployments?')?
      response([]):url.endsWith('/upload-token')?response({jwt:'synthetic-private-jwt'}):Response.json({success:true,result:missing});
    await assert.rejects(preflightPages({environment,metadata,directory:dir,allowCreate:true,request}),/pages_missing_hashes_invalid/);
    await assert.rejects(preflightPages({environment,metadata,directory:dir,allowCreate:false,request}),/prior_cd_pages_outcome_requires_reconciliation/);
    await assert.rejects(preflightPages({environment,metadata,directory:dir,allowCreate:true,request,
      expectedBaseline:{source_sha:'e'.repeat(40),deployment_id:id}}),/pages_baseline_changed_after_plan/);
  }
  const result=await preflightPages({environment,metadata,directory:dir,allowCreate:false,request:async(_url,options)=>{
    assert.equal(options.method,'GET');return response(project(deployment(true)));}});
  assert.equal(result.asset_check_performed,false);assert.equal(result.missing_assets,null);assert.equal(result.deployment_id,id);
});

test('transport errors preserve uncertain writes and redact exception details without retrying',async()=>{
  for(const [suffix,method,operation] of [
    ['/deployments?env=production&per_page=25&page=1','GET','deployment_history'],
    ['/deployments','POST','deployment_submit'],
  ]){
    let calls=0;const {api,projectPath}=pagesClient(environment,async()=>{
      calls++;throw new Error(`private ${environment.CLOUDFLARE_API_TOKEN} https://private.invalid/secret`);
    });
    const prefix=method==='GET'?'pages_read_failed':'pages_write_outcome_unknown';
    await assert.rejects(api(projectPath+suffix,{method}),error=>{
      assert.equal(error.message,`${prefix}_${operation}_transport`);
      assert.doesNotMatch(String(error),/private|synthetic-only|https:\/\//);return true;
    });
    assert.equal(calls,1);
  }
});
