import { Request, Response } from 'express';
import db from '../config/db'; // Adjust based on your DB config path

export const getInternsProgress = async (req: Request, res: Response) => {
    try {
        const query = `
            SELECT 
                u.id AS student_id,
                u.full_name, 
                COALESCE(u.ojt_hours_required, 600) AS required_hours, 
                COALESCE(SUM(CASE WHEN a.approval_status = 'Approved' OR a.approval_status IS NULL THEN a.total_hours ELSE 0 END), 0) AS total_hours_rendered,
                MAX(a.date) AS latest_log_date
            FROM users u
            LEFT JOIN attendance a ON u.id = a.user_id
            WHERE u.role = 'student' AND (u.is_active IS NOT FALSE)
            GROUP BY u.id, u.full_name, u.ojt_hours_required
        `;

        const [results]: any = await db.execute(query);

        // Map the results to include status logic for the AdminProgressTracker.tsx
        const formattedData = results.map((row: any) => {
            const totalRendered = Number(row.total_hours_rendered) || 0;
            const reqHours = Number(row.required_hours) || 600;
            const progress = (totalRendered / reqHours) * 100;
            
            return {
                ...row,
                required_hours: reqHours,
                total_hours_rendered: Number(totalRendered.toFixed(2)),
                status: progress >= 100 ? 'Completed' : progress < 30 ? 'At Risk' : 'On Track'
            };
        });

        res.status(200).json(formattedData);
    } catch (error) {
        console.error("Database Error:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};
export const getIndividualInternLogs = async (req: Request, res: Response) => {
    const { studentId } = req.params;
    try {
        const query = `SELECT * FROM mentor_logs WHERE student_id = ? ORDER BY date DESC`;
        const [logs] = await db.execute(query, [studentId]);
        res.status(200).json(logs);
    } catch (error) {
        res.status(500).json({ message: "Error fetching individual logs" });
    }
};

