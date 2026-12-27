import {NextRequest,NextResponse} from "next/server";
const symbols:Record<string,string>={"EURUSD":"EUR/USD","GBPUSD":"GBP/USD","XAUUSD":"XAU/USD"};
export async function GET(req:NextRequest){const symbol=req.nextUrl.searchParams.get("symbol")||"EURUSD";const interval=req.nextUrl.searchParams.get("interval")||"15min";if(!symbols[symbol])return NextResponse.json({error:"Unsupported symbol"}, {status:400});
 const key=process.env.TWELVE_DATA_API_KEY;if(!key)return NextResponse.json({error:"Market data provider is not configured. Add TWELVE_DATA_API_KEY to server environment.",provider:"twelvedata"}, {status:503});
 const url=new URL("https://api.twelvedata.com/time_series");url.searchParams.set("symbol",symbols[symbol]);url.searchParams.set("interval",interval);url.searchParams.set("outputsize","300");url.searchParams.set("apikey",key);
 try{const r=await fetch(url,{next:{revalidate:15}});const data=await r.json();if(!r.ok||data.status==="error")return NextResponse.json({error:data.message||"Provider request failed",provider:"twelvedata"},{status:502});
 const values=(data.values||[]).slice().reverse().map((x:any)=>({time:Math.floor(new Date(x.datetime.replace(" ","T")+"Z").getTime()/1000),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume||0)}));
 return NextResponse.json({symbol,interval,values,provider:"Twelve Data",updatedAt:new Date().toISOString()},{headers:{"Cache-Control":"s-maxage=15, stale-while-revalidate=30"}});
 }catch{return NextResponse.json({error:"Unable to reach market data provider"},{status:502})}
}
