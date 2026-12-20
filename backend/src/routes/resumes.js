const express=require('express');const path=require('path');const fs=require('fs');const multer=require('multer');const{query}=require('../db/connection');const{authenticate,authorize}=require('../middleware/auth');const{parseResume}=require('../utils/resumeParser');const router=express.Router();
const UPLOAD_DIR=path.join(__dirname,'..','..','uploads');fs.mkdirSync(UPLOAD_DIR,{recursive:true});
const storage=multer.diskStorage({destination:(req,file,cb)=>cb(null,UPLOAD_DIR),filename:(req,file,cb)=>cb(null,`${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g,'_')}`)});
const upload=multer({storage,limits:{fileSize:10*1024*1024},fileFilter:(req,file,cb)=>['.pdf','.docx','.png','.jpg','.jpeg'].includes(path.extname(file.originalname).toLowerCase())?cb(null,true):cb(new Error('Unsupported file type. Allowed: PDF, DOCX, PNG, JPG.'))});
router.post('/',authenticate,authorize('applicant'),upload.single('resume'),async(req,res,next)=>{if(!req.file)return res.status(400).json({error:'No file uploaded (field name must be "resume").'});try{let p=(await query('SELECT * FROM applicant_profiles WHERE user_id=$1',[req.user.id])).rows[0];if(!p){await query('INSERT INTO applicant_profiles(user_id) VALUES($1)',[req.user.id]);p=(await query('SELECT * FROM applicant_profiles WHERE user_id=$1',[req.user.id])).rows[0];}const{file_format,parsed_text}=await parseResume(req.file.path,req.file.originalname);const rel=path.relative(path.join(__dirname,'..','..'),req.file.path);const r=await query('INSERT INTO resumes(applicant_id,file_path,file_format,parsed_text) VALUES($1,$2,$3,$4) RETURNING *',[p.id,rel,file_format,parsed_text]);res.status(201).json({resume:r.rows[0]});}catch(e){fs.unlink(req.file.path,()=>{});next(e);}});
router.get('/mine',authenticate,authorize('applicant'),async(req,res,next)=>{try{const p=(await query('SELECT id FROM applicant_profiles WHERE user_id=$1',[req.user.id])).rows[0];if(!p)return res.json({resumes:[]});const r=await query('SELECT * FROM resumes WHERE applicant_id=$1 ORDER BY uploaded_at DESC',[p.id]);res.json({resumes:r.rows});}catch(e){next(e);}});

// GET /api/resumes/:id/download
router.get('/:id/download', authenticate, async (req, res, next) => {
  try {
    const r = await query(
      `SELECT r.*, ap.user_id AS owner_user_id
       FROM resumes r JOIN applicant_profiles ap ON ap.id = r.applicant_id
       WHERE r.id = $1`,
      [req.params.id]
    );
    const resume = r.rows[0];
    if (!resume) return res.status(404).json({ error: 'Resume not found.' });

    const isOwner = req.user.role === 'applicant' && req.user.id === resume.owner_user_id;
    const isStaff = ['hr_manager', 'hiring_manager', 'interviewer'].includes(req.user.role);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: 'You are not authorized to download this resume.' });
    }

    const absolutePath = path.join(__dirname, '..', '..', resume.file_path);
    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: 'Resume file is missing from storage.' });
    }

    const rawName = path.basename(resume.file_path);
    const cleanName = rawName.replace(/^\d+-/, '') || rawName;
    res.download(absolutePath, cleanName);
  } catch (e) {
    next(e);
  }
});

// PUT /api/resumes/:id — replace an applicant's own resume file (the "Edit" action)
router.put('/:id', authenticate, authorize('applicant'), upload.single('resume'), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded (field name must be "resume").' });
  try {
    const existing = await query(
      `SELECT r.*, ap.user_id AS owner_user_id
       FROM resumes r JOIN applicant_profiles ap ON ap.id = r.applicant_id
       WHERE r.id = $1`,
      [req.params.id]
    );
    const resume = existing.rows[0];
    if (!resume) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ error: 'Resume not found.' });
    }
    if (resume.owner_user_id !== req.user.id) {
      fs.unlink(req.file.path, () => {});
      return res.status(403).json({ error: 'You can only edit your own resumes.' });
    }

    const { file_format, parsed_text } = await parseResume(req.file.path, req.file.originalname);
    const rel = path.relative(path.join(__dirname, '..', '..'), req.file.path);

    const updated = await query(
      'UPDATE resumes SET file_path=$1, file_format=$2, parsed_text=$3, uploaded_at=NOW() WHERE id=$4 RETURNING *',
      [rel, file_format, parsed_text, req.params.id]
    );

    const oldAbsolutePath = path.join(__dirname, '..', '..', resume.file_path);
    fs.unlink(oldAbsolutePath, () => {});

    res.json({ resume: updated.rows[0] });
  } catch (e) {
    fs.unlink(req.file.path, () => {});
    next(e);
  }
});

// DELETE /api/resumes/:id — remove an applicant's own resume
router.delete('/:id', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const existing = await query(
      `SELECT r.*, ap.user_id AS owner_user_id
       FROM resumes r JOIN applicant_profiles ap ON ap.id = r.applicant_id
       WHERE r.id = $1`,
      [req.params.id]
    );
    const resume = existing.rows[0];
    if (!resume) return res.status(404).json({ error: 'Resume not found.' });
    if (resume.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own resumes.' });
    }

    await query('DELETE FROM resumes WHERE id=$1', [req.params.id]);

    const absolutePath = path.join(__dirname, '..', '..', resume.file_path);
    fs.unlink(absolutePath, () => {});

    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

module.exports=router;