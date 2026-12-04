import PageMeta from "@/components/layout/PageMeta";
import { useEffect,useState } from "react";
import { assetUrl } from "@/config/env";
import { Link, useParams } from "react-router-dom";

import {
  getActivityById
} from "@/services/public/websiteService";
import { formatDateId } from "@/utils/format";

export default function ActivityDetailPage() {

  const { id } = useParams();

  const [activity,setActivity] =
    useState(null);

  const [failed,setFailed] =
    useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {

    try {
      const res =
        await getActivityById(id);

      setActivity(res.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  if (failed) {
    return (
      <div className="py-20 px-6 text-center space-y-3">
        <PageMeta title="Kegiatan tidak ditemukan" noindex />
        <p className="font-semibold text-slate-700">Kegiatan tidak ditemukan atau gagal dimuat.</p>
        <Link to="/activities" className="font-bold text-blue-600 hover:underline">Kembali ke daftar kegiatan</Link>
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="py-20 text-center text-slate-500">
        Memuat...
      </div>
    );
  }

  return (
    <section className="py-20">
      <PageMeta title={activity.title} description={(activity.description || "").slice(0, 155)} />

      <div className="max-w-5xl mx-auto px-6">

        <img
          src={assetUrl(activity.cover_image)}
          alt={activity.title}
          className="
          w-full
          h-[500px]
          object-cover
          rounded-3xl
          "
        />

        <div className="mt-10">

          <h1 className="
          text-5xl
          font-bold
          ">
            {activity.title}
          </h1>

          <div className="
          flex
          gap-6
          mt-4
          text-gray-500
          ">
            <span>
              📅 {formatDateId(activity.activity_date) || "-"}
            </span>

            <span>
              📍 {activity.location}
            </span>
          </div>

          <div className="
          mt-8
          prose
          max-w-none
          ">
            {activity.description}
          </div>

        </div>

      </div>

    </section>
  );
}