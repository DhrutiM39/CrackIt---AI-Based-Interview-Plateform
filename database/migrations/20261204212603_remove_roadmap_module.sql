BEGIN;

DELETE FROM public.ai_logs
WHERE feature_name = 'roadmap_generate';

DROP TABLE IF EXISTS public.roadmap_milestones;
DROP TABLE IF EXISTS public.roadmaps;

COMMIT;