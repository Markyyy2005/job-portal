const express=require('express');const{query}=require('../db/connection');const{authenticate,authorize}=require('../middleware/auth');const router=express.Router();
router.get('/summary',authenticate,authorize('hr_manager','hiring_manager'),async(req,res,next)=>{try{
const totals=(await query(`SELECT (SELECT COUNT(*) FROM job_postings) AS total_jobs,(SELECT COUNT(*) FROM job_postings WHERE status='open') AS open_jobs,(SELECT COUNT(*) FROM applications) AS total_applications,(SELECT COUNT(*) FROM applications WHERE status='hired') AS total_hired`)).rows[0];
const byStatus=(await query('SELECT status,COUNT(*)::int AS count FROM applications GROUP BY status')).rows;
const byJob=(await query(`SELECT j.title,COUNT(a.id)::int AS applicant_count,AVG(a.score) AS avg_score FROM job_postings j LEFT JOIN applications a ON a.job_posting_id=j.id GROUP BY j.id ORDER BY applicant_count DESC`)).rows;
const timeToHire=(await query(`SELECT j.title,EXTRACT(EPOCH FROM (COALESCE(a.updated_at,a.created_at)-a.created_at))/86400 AS days_open FROM applications a JOIN job_postings j ON j.id=a.job_posting_id WHERE a.status='hired'`)).rows;
// Applications received per month, last 6 months — for the trend chart.
const trend=(await query(`SELECT to_char(date_trunc('month',created_at),'YYYY-MM') AS month,COUNT(*)::int AS count FROM applications WHERE created_at >= NOW() - INTERVAL '6 months' GROUP BY 1 ORDER BY 1`)).rows;
// Average calendar days from application to hire, across all hires (single headline stat).
const avgRow=(await query(`SELECT AVG(EXTRACT(EPOCH FROM (updated_at-created_at))/86400) AS avg_days FROM applications WHERE status='hired'`)).rows[0];
const avgTimeToHire=avgRow.avg_days!==null?Math.round(Number(avgRow.avg_days)*10)/10:null;
// Auto-rejected count: applications a required criterion knocked out automatically.
const autoRejected=(await query(`SELECT COUNT(*)::int AS count FROM applications WHERE (score_breakdown->>'autoRejected')::boolean IS TRUE`)).rows[0];
res.json({totals,byStatus,byJob,timeToHire,trend,avgTimeToHire,autoRejected:autoRejected.count});
}catch(e){next(e);}});
module.exports=router;