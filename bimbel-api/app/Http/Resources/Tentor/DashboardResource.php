<?php

namespace App\Http\Resources\Tentor;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DashboardResource extends JsonResource {
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array {
        return [
            'tentor_name'       => $this['tentor_name'],
            'summary'           => $this['summary'],
            'next_session'      => $this['next_session'],
            'following_session' => $this['following_session'],
            'today_schedules'   => $this['today_schedules'],
            'needs_attention'   => $this['needs_attention'],
            'attention_summary' => $this['attention_summary'],
            'recent_activities' => $this['recent_activities']
        ];
    }
}
