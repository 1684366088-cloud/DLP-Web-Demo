'use strict';

// Domain adapter. Views use DTOs and commands; storage and demo decisions live here.
window.DlpMock = (() => {
  const key = 'dlp-prototype-v1';
  const rights = ['阅读', '编辑', '复制', '打印', '分发', '完全控制'];
  const classes = ['USB移动存储','MTP','蓝牙','Wi-Fi','调制解调器','并口','PCMCIA','红外'];
  const deviceOperations = {
    'USB移动存储':['读取存储','写入存储'],'MTP':['文件传入','文件传出'],'蓝牙':['蓝牙文件传输'],
    'Wi-Fi':['启用接口','联网使用'],'调制解调器':['启用接口','拨号使用'],'并口':['启用接口','外设通信'],
    'PCMCIA':['启用插槽','使用扩展卡'],'红外':['启用接口','红外文件传输']
  };
  const seed = {
    terminals: [
      {id:'DEMO-WIN-01', os:'Windows 11', arch:'x64', version:'0.1', status:'在线', policy:'—'},
      {id:'DEMO-MAC-01', os:'macOS', arch:'arm64', version:'0.1', status:'在线', policy:'—'},
      {id:'DEMO-LINUX-01', os:'国产 Linux', arch:'x64', version:'0.1', status:'离线', policy:'—'}
    ],
    events: [], devices: [], documents: [], rules: [], policies: [], disks: [], results: [],
    organizations:[{id:'DEMO-DEPT-FIN',name:'演示财务部'},{id:'DEMO-DEPT-RD',name:'演示研发部'}],
    people:[{id:'DEMO-FIN',name:'演示财务用户',department:'DEMO-DEPT-FIN',terminal:'DEMO-WIN-01'},
      {id:'DEMO-RD',name:'演示研发用户',department:'DEMO-DEPT-RD',terminal:'DEMO-LINUX-01'}],
    releases: [], policyRegistry: [], libraryEntries: [], libraryVersions: [], discoveryRuns: [], connectorRuns: [],deliveryControls: [], qaEnvironments: [],qaCases: [],qaSamples: [],qaRuns: [],assetFilters: [],assetAttachments: [],ruleReviews: [],ruleReviewRuns: [],aiCandidates: [],proofPolicies: [],proofPolicyRuns: [],proofPermits: [],documentLabels: [],protectedDocuments: [],deliveryArtifacts: [],acceptanceFixtures: [],acceptanceFixtureRuns: [],
    assets: [], channels: [], formats: [], ai: [], delivery: [], formatControls: [], formatRuns: [], ruleSceneRuns: [], aiProfiles: [], aiRuns: [], channelProfiles: [], channelRuns: [], channelGrants: [], testPlans: [], testLabRuns: [], deliveryReviews: [], deploymentProfiles: [], assetEntries: [], policyScenes: [], policySceneRuns: [], outboundSamples: [], adminRecords: [], adminRuns: [], configurationBackups: []
  };
  let state = structuredClone(seed);
  try { Object.assign(state, JSON.parse(localStorage.getItem(key)) || {}); } catch {}
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(state)); } catch {} };
  const list = kind => structuredClone(state[kind]);
  const get = (kind,id) => state[kind].find(item => item.id === id);
  function save(kind, entry) {
    const id = entry.id || self.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
    const previous = get(kind,id);
    const item = {...previous,...entry,id};
    if (previous) Object.assign(previous,item);
    else state[kind].unshift(item);
    persist();
    return structuredClone(item);
  }
  function event(channel,object,operation,outcome,reason,terminal='—',actor='演示管理员') {
    const time = new Date().toISOString();
    return save('events',{channel,object,operation,outcome,reason,terminal,actor,time,source:'模拟',syncStatus:'已上传',uploadedAt:time});
  }
  function ingestAuditEvent(input) {
    if (!input.id || !Number.isFinite(Date.parse(input.time))) throw Error('必须提供事件编号和有效时间');
    const existing=get('events',input.id);
    if (existing) return {duplicate:true,event:structuredClone(existing)};
    return {duplicate:false,event:save('events',{
      risk:'未知',actual:'未知',handling:'未处理',syncStatus:'已上传',...input
    })};
  }
  function handleAuditEvent(id,data,role) {
    if (role!=='管理员' || !['未处理','处理中','已关闭'].includes(data.handling)) throw Error('角色或处置状态无效');
    if (!get('events',id)) throw Error('事件不存在');
    const previous=get('events',id).handling || '未处理';
    const updated=save('events',{id,handling:data.handling,note:data.note});
    const audit=event('管理审计',id,'更新风险事件处置','已记录',previous+' → '+data.handling,'—',role);
    save('events',{id:audit.id,adminCategory:'风险处置',risk:'低'});
    return updated;
  }
  function retryAuditFixture(id,action,role) {
    const record=get('events',id);
    if (role!=='管理员' || !record?.fixture || !['待补传','补传失败'].includes(record.syncStatus)) {
      throw Error('仅可重试待补传的授权演示事件');
    }
    if (!['成功','失败'].includes(action)) throw Error('无效的同步结果');
    const syncStatus=action==='成功'?'已补传':'补传失败';
    const time=new Date().toISOString();
    save('events',{id,syncStatus,lastAttemptAt:time,...(action==='成功'?{uploadedAt:time}:{})});
    return event('管理审计',id,'重试模拟日志补传',syncStatus,'原事件编号保持不变','—',role);
  }
  function retainAuditFixtures({days,handling,mode},role) {
    if (role!=='管理员' || !Number.isInteger(days) || days<1) throw Error('需要授权管理员及正整数保留期');
    const cutoff=Date.now()-days*86400_000;
    const removed=state.events.filter(row=>row.fixture===true && row.handling===handling &&
      !['待补传','补传失败'].includes(row.syncStatus) && Date.parse(row.time)<cutoff);
    if (mode==='确认清理') {
      const identifiers=new Set(removed.map(row=>row.id));
      state.events=state.events.filter(row=>!identifiers.has(row.id));
      event('管理审计','演示保留策略','清理到期样本','已记录',removed.length+' 条','—',role);
    }
    return removed.length;
  }
  function deviceAccess(id,category,terminal,operation='接入') {
    const device = get('devices',id);
    const scope = device?.category === category && device.status === '已授权' &&
      (device.terminal === '全部终端' || device.terminal === terminal);
    const supported = operation==='接入' || deviceOperations[category]?.includes(operation);
    const allowed = scope && supported && !(device.access==='仅准入' && operation!=='接入') &&
      !(device.access==='仅类别首项动作' && operation!=='接入' && operation!==deviceOperations[category][0]);
    let reason = '登记、授权及终端范围均匹配';
    if (!device) reason='设备未登记';
    else if (!scope) reason='设备类别、授权状态或终端范围不匹配';
    else if (!supported) reason='操作不适用于该设备类别';
    else if (!allowed) reason='设备已准入，但该动作未获授权';
    return event('外设',id,operation+' '+category,allowed?'放行':'拒绝',reason,terminal);
  }
  function manageDocumentGrant(id,actor,limit) {
    const document=get('documents',id);
    if (!document || document.status!=='生效'||document.user!==actor||
        !document.rights.includes('完全控制')||!document.canManage) {
      return event('文档权限',document?.name || '未知文件','授权边界核验','拒绝','主体没有委托的授权管理权限','—',actor);
    }
    if (!Number.isInteger(limit)||limit<1||document.readLimit>0&&limit>document.readLimit) {
      return event('文档权限',document.name,'授权边界核验','拒绝','委托管理只允许收紧阅读配额','—',actor);
    }
    save('documents',{id,readLimit:limit});
    return event('文档权限',document.name,'授权边界核验','已记录','新阅读配额 '+limit+'，其他主体及权限不变','—',actor);
  }
  function documentAccess(id,user,operation,elapsed,execution='成功',destination='企业内部') {
    const item = get('documents',id);
    let reason = '';
    if (!item || item.status === '已撤销' || user !== item.user) reason = '文档未授权、已撤销或主体不匹配';
    else if (!item.rights.includes(operation) && !item.rights.includes('完全控制')) reason = '未授予该动作权限';
    else if (operation==='分发' && destination!==(item.destination || '企业内部')) reason='分发目的超出授权范围';
    else if (item.duration > 0 && elapsed >= item.duration) reason = '已超过模拟会话时长';
    else if (operation === '阅读' && item.readLimit > 0 && item.reads >= item.readLimit) reason = '阅读配额已用完';
    else if (operation === '打印' && item.printLimit > 0 && item.prints >= item.printLimit) reason = '打印配额已用完';
    if (!reason && execution !== '成功') {
      return event('文档权限',item.name,operation,execution,'操作'+execution+'，未消耗权限配额','—',user);
    }
    if (!reason && operation === '阅读') item.reads++;
    if (!reason && operation === '打印') item.prints++;
    return event('文档权限',item?.name || id,operation,reason?'拒绝':'放行',reason || (operation==='分发'?'授权分发范围：'+destination:'授权及额度检查通过'),'—',user);
  }
  const diskTransitions = {
    '待审批加密': ['审批加密','加密中'],
    '加密中': ['完成加密','已加密'],
    '已加密': ['申请解密','待审批解密'],
    '待审批解密': ['审批解密','解密中'],
    '解密中': ['完成解密','已解密'],
    '已解密': ['申请加密','待审批加密']
  };
  function diskCommand(id,command,role='审批员',authorization={}) {
    const disk = get('disks',id);
    if (!disk) throw Error('磁盘记录不存在');
    const transition = diskTransitions[disk.status];
    let reason = '';
    if (['审批加密','审批解密','授权恢复'].includes(command) && role !== '审批员') {
      return event('磁盘',disk.volume,command,'拒绝','当前演示角色无审批权限',disk.terminal,role);
    }
    if (command === transition[0]) {
      disk.status = transition[1];
      disk.progress = ['加密中','解密中'].includes(disk.status) ? 50 :
        disk.status === '已加密' ? 100 : disk.status === '已解密' ? 0 : disk.progress;
      reason = disk.status;
    } else if (command === '授权恢复' && ['已加密','待审批解密'].includes(disk.status)) {
      if (!authorization.recipient || !authorization.ticket) throw Error('请登记恢复主体及工单');
      disk.recovery = '已记录模拟恢复授权';
      disk.recoveryTicket = authorization.ticket;
      disk.recoveryRecipient = authorization.recipient;
      reason = '已记录恢复授权 · '+authorization.recipient+' · '+authorization.ticket;
    } else {
      throw Error('当前状态无法执行此操作');
    }
    return event('磁盘',disk.volume,command,'已记录',reason,disk.terminal,role);
  }
  function diskScenario(id,scenario) {
    const disk = get('disks',id);
    const protectedData = ['已加密','待审批解密'].includes(disk.status);
    return event('磁盘',disk.volume,scenario, protectedData?'拒绝读取明文':'保护未确认',
      protectedData?'原加密数据仍受保护；重装操作本身不在判断范围':'当前模拟状态未达到完整加密',disk.terminal);
  }
  // Fixed positive/negative fixtures exercise workflow only. No user content is inspected.
  function simulatePolicy(terminal,channel,sample) {
    const device = get('terminals',terminal);
    const available = device.status==='离线' ? (device.cachedPolicies || []) : state.policies;
    const matching = available.filter(p => p.status === '已发布' &&
      p.channel === channel && (p.terminal === '全部终端' || p.terminal === terminal) &&
      (device.status === '在线' || p.offline)).sort((a,b)=>a.priority-b.priority);
    const match = sample === '违规样本' && matching.find(p => device.status==='离线'?p.ruleSnapshot || get('rules',p.rule):get('rules',p.rule));
    const reason = match ? '模拟命中策略：' + match.name : '未命中已发布策略';
    if (device.status==='离线') {
      return save('events',{channel,object:sample,operation:'模拟外发',outcome:match?match.action:'放行',
        reason,terminal,actor:'演示用户',time:new Date().toISOString(),source:'模拟',syncStatus:'待补传'});
    }
    return event(channel,sample,'模拟外发',match ? match.action : '放行',reason,terminal);
  }
  function publish(id) {
    const item = get('policies',id);
    item.status = '已发布';
    item.version = (item.version || 0) + 1;
    for (const terminal of state.terminals) {
      if (terminal.status === '在线' && (item.terminal === '全部终端' || terminal.id === item.terminal)) {
        terminal.policy = item.name + ' v' + item.version;
        terminal.cachedPolicies = policySnapshot(terminal.id);
      }
    }
    return event(item.channel,item.name,'模拟发布','已发布','在线终端更新版本；离线终端待同步',item.terminal);
  }
  function policySnapshot(id) {
    return structuredClone(state.policies.filter(p=>p.status==='已发布'&&(p.terminal===id||p.terminal==='全部终端'))
      .map(policy=>({...policy,ruleSnapshot:get('rules',policy.rule) || null})));
  }
  function changeTerminal(id,status) {
    const terminal = get('terminals',id);
    if (status==='离线' && terminal.status==='在线' && !terminal.cachedPolicies) terminal.cachedPolicies = policySnapshot(id);
    terminal.status = status;
    if (status === '在线') {
      terminal.cachedPolicies = policySnapshot(id);
      for (const item of state.events.filter(event=>event.terminal===id&&event.syncStatus==='待补传')) {
        item.syncStatus = '已补传';
        item.uploadedAt = new Date().toISOString();
      }
      terminal.lastSeen = new Date().toISOString();
      const latest = state.events.find(item => item.operation === '模拟发布' &&
        (item.terminal === id || item.terminal === '全部终端'));
      const policy = latest && state.policies.find(item => item.name === latest.object && item.status === '已发布');
      if (policy) terminal.policy = policy.name + ' v' + policy.version;
    }
    return event('终端',id,'状态同步','已记录',status,id);
  }
  function removeOrganizationRecord(kind,id) {
    if (!['people','organizations'].includes(kind)) throw Error('无权移除此记录类型');
    if (kind==='organizations' && state.people.some(user=>user.department===id)) throw Error('还有成员关联该部门');
    state[kind]=state[kind].filter(item=>item.id!==id);
    event('管理审计',id,'删除模拟组织记录','已记录','已移除演示记录');
  }
  function deployPolicy(data) {
    if (!get('policies',data.policy) || !get('rules',data.rule)) throw Error('需要有效的策略及识别规则');
    const group = terminal=>terminal.group || (terminal.id==='DEMO-WIN-01'?'财务组':'研发组');
    const scope=terminal=>({
      '终端组':()=>group(terminal)===data.target,
      '部门':()=>state.people.some(user=>user.department===data.target&&user.terminal===terminal.id),
      '用户':()=>state.people.some(user=>user.id===data.target&&user.terminal===terminal.id)
    })[data.scope]?.();
    const terminals=state.terminals.filter(scope);
    if (!terminals.length) throw Error('当前目标没有关联的终端');
    const version=1+Math.max(0,...state.releases.filter(r=>r.policy===data.policy).map(r=>r.version));
    const receipts=terminals.map(terminal=>({
      terminal:terminal.id,status:terminal.status==='在线'?'待接收':'离线待接收'
    }));
    const release=save('releases',{...data,version,receipts,time:new Date().toISOString()});
    event('管理审计',release.id,'发布模拟策略','已记录','版本 v'+version+'；目标终端 '+receipts.length+' 台');
    return release;
  }
  function receivePolicy(id,terminalId,action) {
    const release=get('releases',id);
    const terminal=get('terminals',terminalId);
    const receipt=release?.receipts.find(item=>item.terminal===terminalId);
    if (!receipt || !terminal || !['成功','失败'].includes(action)) throw Error('无有效的终端回执');
    if (receipt.status==='已同步') throw Error('终端已确认此版本');
    if (terminal.status!=='在线') throw Error('终端离线，等待恢复后同步');
    const prior=state.releases.some(other=>other.policy===release.policy && other.version>release.version &&
      other.receipts.some(item=>item.terminal===terminalId&&item.status==='已同步'));
    if (prior) throw Error('当前终端已同步更高版本');
    receipt.status=action==='成功'?'已同步':'同步失败';
    receipt.time=new Date().toISOString();
    if (receipt.status==='已同步') {
      terminal.policy='v'+release.version+' / '+(get('policies',release.policy)?.name || release.policy);
      terminal.publishedRule=release.rule;
      terminal.publishedFingerprints=release.fingerprintVersion;
    }
    return event('终端',terminalId,'策略版本回执',receipt.status,'v'+release.version+' · '+release.fingerprintVersion,terminalId);
  }
  function removeAdminEntry(kind,id) {
    if (!['policyRegistry','libraryEntries'].includes(kind)) throw Error('此集合禁止从管理页删除');
    state[kind]=state[kind].filter(row=>row.id!==id);
    persist();
  }
  const backupKeys=['policies','rules','devices','documents','formatControls','channelProfiles',
    'organizations','people','policyRegistry','libraryEntries','libraryVersions','terminals','releases'];
  function backupConfiguration(name) {
    const data=Object.fromEntries(backupKeys.map(key=>[key,list(key)]));
    return save('configurationBackups',{id:name?undefined:'latest',name,time:new Date().toISOString(),data});
  }
  function restoreConfiguration(id='latest') {
    const backup=get('configurationBackups',id);
    if (!backup) return false;
    for (const key of backupKeys) {
      if (Array.isArray(backup.data[key])) state[key]=structuredClone(backup.data[key]);
    }
    persist();
    return true;
  }
  return Object.freeze({list,save,event,deviceAccess,documentAccess,diskCommand,diskScenario,backupConfiguration,restoreConfiguration,
    simulatePolicy,publish,changeTerminal,rights,classes,deviceOperations,diskTransitions,ingestAuditEvent,handleAuditEvent,retainAuditFixtures,removeOrganizationRecord,deployPolicy,receivePolicy,retryAuditFixture,removeAdminEntry,manageDocumentGrant});
})();
