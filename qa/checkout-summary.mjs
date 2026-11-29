// Read-only reconciliation of provider-confirmed test orders. Not a wallet.
export function summarizeQA(orders=[]){
  const rows=new Map();
  for(const row of orders){
    if(!row||!/^ORDTST[A-Za-z0-9_-]{1,94}$/.test(String(row.id)))continue;
    const prev=rows.get(row.id);
    if(!prev||Date.parse(row.checked_at)>Date.parse(prev.checked_at))rows.set(row.id,row);
  }
  let confirmed=0, count=0, pending=0, review=0;
  for(const row of rows.values()){
    if(row.status==='processed'&&row.detail==='accredited'){
      if(Number.isSafeInteger(row.amount)&&row.amount>=1000&&row.amount<=50000&&row.paid_amount===row.amount){confirmed+=row.amount;count++;}else review++;
    }else if(['created','pending','action_required','in_process'].includes(row.status))pending++;
  }
  return {confirmed,count,pending,review,visible:rows.size};
}
