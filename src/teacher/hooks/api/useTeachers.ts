import { useQuery } from "@tanstack/react-query";
import SessionContext from "../../../auth/contexts/SessionContext";
import { OutletContextType } from "../../../auth/AdminWrapper";
import { useOutletContext } from "react-router-dom";
import { useContext } from "react";

/** `env`: TEACHER_LIST in the server's install config; `db`: added through the admin API */
export type TeacherSource = "env" | "db";

export type TeacherInfo = {
  email: string;
  /** empty if just removed (but still active until the next restart) */
  sources: TeacherSource[];
  /** whether the running server already treats them as a teacher */
  active: boolean;
  added_by: string | null;
  added_at: string | null;
};

export type TeacherList = {
  teachers: TeacherInfo[];
  /** true if any change is waiting for a server restart */
  restart_required: boolean;
};

export const TEACHERS_QUERY_KEY = ["teachers"];

/** GET /api/admin/teachers (server v1.0+) */
export const useTeachers = () => {
  const { urlBase }: OutletContextType = useOutletContext();
  const { token } = useContext(SessionContext);
  return useQuery<TeacherList, Error>({
    queryKey: TEACHERS_QUERY_KEY,
    queryFn: async () => {
      const resp = await fetch(`${urlBase}/api/admin/teachers`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!resp.ok) {
        throw new Error(
          `Failed to fetch teachers: ${resp.status} ${resp.statusText}`
        );
      }
      return (await resp.json()) as TeacherList;
    },
    enabled: !!urlBase && !!token,
  });
};
