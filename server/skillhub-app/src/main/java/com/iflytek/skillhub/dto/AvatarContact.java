package com.iflytek.skillhub.dto;

import java.util.Map;
import java.util.regex.Pattern;

/** Only directory IDs in the Feishu open_id format can be used for chat. */
final class AvatarContact {
    private static final Pattern FEISHU_ID = Pattern.compile("ou_[A-Za-z0-9_-]{1,125}");

    private AvatarContact() {}

    static String feishuOpenId(Map<String, Object> profile) {
        if (!(profile.get("openId") instanceof String value)) return null;
        String id = value.strip();
        return FEISHU_ID.matcher(id).matches() ? id : null;
    }
}
