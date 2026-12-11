import { S3Client } from "@aws-sdk/client-s3";


export const s3=S3Client(
    {
        region:process.env.AWS_REGION,
        credential:{
            accessKeyId:process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey:AWS_SECRET_KEY
        }
    })

