export class ApiError extends Error{status:number;constructor(message:string,status:number){super(message);this.status=status;}}
export async function api<T>(path:string,options:{method?:string;body?:unknown;csrf?:string}={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{method:options.method||'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(options.body!==undefined?{'Content-Type':'application/json'}:{}),...(options.csrf?{'X-CSRF-Token':options.csrf}:{})},...(options.body!==undefined?{body:JSON.stringify(options.body)}:{}),signal:AbortSignal.timeout(20000)});}catch{throw new ApiError('تعذر الاتصال بالخادم. تأكد من الاتصال وعاود المحاولة. / Server unavailable.',0);}
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new ApiError(data.error||'Something went wrong. Please try again.',response.status);return data as T;
}
