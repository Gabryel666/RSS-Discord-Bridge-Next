// Explicit GitHub workflow inputs are the only way to bypass intervals on Actions.
export function collectionRequest({event='',forceInput='',sourceInput='',args=[]}={}){
 if(event){
  if(event!=='workflow_dispatch')return {force:false,sourceId:null};
  return {force:forceInput==='true'||forceInput===true,sourceId:String(sourceInput||'').trim()||null};
 }
 const index=args.indexOf('--source-id');
 if(index>=0&&(!args[index+1]||args[index+1].startsWith('--')))throw Error('Indiquez un identifiant de flux après --source-id.');
 return {force:args.includes('--force'),sourceId:index>=0?args[index+1]:null};
}
