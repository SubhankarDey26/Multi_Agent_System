import proxy from "express-http-proxy"

export const proxyWithHeader=(serviceUrl, options={})=>{
    return proxy(serviceUrl,{
        ...options,
        proxyReqOptDecorator:(proxyReqOpts,srcReq)=>{
            if(srcReq.user?.userId){
                proxyReqOpts.headers["x-user-id"]=String(srcReq.user.userId)
            }
            if(process.env.INTERNAL_API_KEY){
                proxyReqOpts.headers["x-internal-key"]=process.env.INTERNAL_API_KEY
            }

            return proxyReqOpts
        }
    })
}