'use strict';

function deliveryReviewPage() {
  const specifications = [
    ['部署版本','依赖及配置入口','三类终端管理范围'],
    ['Windows 构建号和架构','安装包版本','签名材料或授权责任'],
    ['macOS 版本和芯片架构','安装包版本','证书及系统授权责任'],
    ['Linux 发行版和架构','安装包及依赖版本','其他发行版适配边界'],
    ['环境及用例入口','执行和验证入口','报告入口'],
    ['需求编号和测试用例','环境、数据和运行版本','实际结果、预期和证据'],
    ['系统 × 应用 × 版本 × 动作','审计、报警、阻断组合','文件格式和解析能力'],
    ['服务器和客户端前置条件','安装、升级及卸载说明','故障排查和回退'],
    ['管理端操作说明','受管客户端操作说明','常见错误与处理'],
    ['软件组件和版本','许可及有效期','证书、账号及费用承担'],
    ['约定源码和构建版本','脚本与构建依赖','无授权组件排除记录'],
    ['项目新增成果归属','既有组件归属','第三方许可边界'],
    ['冻结的系统、架构及应用','动作、字段及可用处置','条件项验证和书面确认'],
    ['资源清单及负责人','交付时间与使用权限','缺失资源的处理方式'],
    ['验收基准版本','变化后的目标版本','合同维护适用结论'],
    ['采集目的及业务范围','保留期限与管理权限','字段最小化、脱敏方法'],
    ['新增或修改指标','范围、用例及工期影响','费用影响与审批单'],
    ['确认的一期需求及交付物','条件项通过与确认记录','付款节点或合同条款引用']
  ];
  const entries = req.filter(item=>item.id.startsWith('10.'));
  const selected = entries.find(item=>item.id===location.hash.split('/')[1]) || entries[0];
  const index = Number(selected.id.split('.')[1]);
  const labels = specifications[index-1];
  const item = api.list('deliveryReviews').find(review=>review.id===selected.id);
  const picker = DlpUI.control({key:'deliveryRequirement',label:'交付指标',value:selected.id,
    options:entries.map(entry=>[entry.id,entry.id+' '+entry.title])});
  picker.onchange = ()=>{location.hash='delivery/'+picker.value;};
  function edit() {
    const fields = labels.map((label,i)=>({...field('detail'+i,label,item?.['detail'+i]),required:false}));
    form('登记交付评审 · '+selected.id,[
      ...fields,field('owner','评审责任人',item?.owner || '演示负责人'),
      field('scope','交付范围',item?.scope || '一期候选',['一期候选','条件项','二期另议','不适用']),
      field('reference','评审附件编号',item?.reference || 'DEMO-EVIDENCE')
    ],data=>update('deliveryReviews',{...data,id:selected.id,status:'待评审'}));
  }
  function review() {
    if (!item) return details('尚未登记',[['指标',selected.id]]);
    form('核对交付条件 · '+selected.id,[
      field('role','评审角色','项目负责人',['项目负责人','浏览者']),
      toggle('signed','已有书面确认示例'),
      toggle('validated','已完成模拟技术核对')
    ],data=>{
      if (data.role!=='项目负责人') throw Error('浏览者不可记录评审结论');
      const missing = labels.filter((_,i)=>!item['detail'+i]);
      let status = '模拟评审通过';
      let reason = '记录齐备，已核对书面确认示例';
      if (item.scope==='二期另议'||item.scope==='不适用') {
        status = '不计入一期';
        reason = item.scope;
      } else if (missing.length) {
        status = '缺少资料';
        reason = '待补：'+missing.join('、');
      } else if (!data.signed || item.scope==='条件项' && !data.validated) {
        status = '待确认';
        reason = '书面确认或条件项技术核对尚未完成';
      }
      update('deliveryReviews',{id:selected.id,status,reason});
      return api.event('交付评审',selected.title,'模拟评审',status,reason,'—',data.role);
    },'记录评审结论');
  }
  return panel('交付条件与评审',
    group(picker,button('登记评审材料',edit,true),button('核对交付条件',review)),
    table(['核对项','当前记录'],labels.map((label,i)=>[label,item?.['detail'+i] || '待登记'])),
    table(['责任人','交付范围','附件编号','结论','原因'],[
      [item?.owner,item?.scope,item?.reference,item?.status || '未评审',item?.reason]
    ]),
    el('p','评审记录用于确认交付方案，未连接签字、合同或付款系统。','muted'));
}
