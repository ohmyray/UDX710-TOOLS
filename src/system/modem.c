/**
 * @file modem.c
 * @brief Modem control (Go: system/modem.go)
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <glib.h>
#include "modem.h"
#include "sysinfo.h"
#include "ofono.h"

/* 切卡涉及 modem 上下线与注册，比普通查询慢，单独放宽超时 */
#define SWITCH_TIMEOUT_MS 15000

/* 有效的网络模式 */
static const char *valid_modes[] = {"lte_only", "nr_5g_only", "nr_5g_lte_auto", "nsa_only", NULL};
static const char *valid_slots[] = {"slot1", "slot2", NULL};

int is_valid_network_mode(const char *mode) {
    if (!mode) return 0;
    for (int i = 0; valid_modes[i]; i++) {
        if (strcmp(mode, valid_modes[i]) == 0) return 1;
    }
    return 0;
}

int is_valid_slot(const char *slot) {
    if (!slot) return 0;
    for (int i = 0; valid_slots[i]; i++) {
        if (strcmp(slot, valid_slots[i]) == 0) return 1;
    }
    return 0;
}

int get_network_mode_code(const char *mode) {
    if (!mode) return -1;
    if (strcmp(mode, "lte_only") == 0) return MODE_LTE_ONLY;
    if (strcmp(mode, "nr_5g_only") == 0) return MODE_NR_5G_ONLY;
    if (strcmp(mode, "nr_5g_lte_auto") == 0) return MODE_NR_5G_LTE_AUTO;
    if (strcmp(mode, "nsa_only") == 0) return MODE_NSA_ONLY;
    return -1;
}

int set_network_mode(const char *mode) {
    return set_network_mode_for_slot(mode, NULL);
}

int set_network_mode_for_slot(const char *mode, const char *slot) {
    char ril_path[32];
    int mode_code;

    if (!is_valid_network_mode(mode)) {
        return -1;
    }

    mode_code = get_network_mode_code(mode);
    if (mode_code < 0) return -1;

    if (!slot || strlen(slot) == 0) {
        char slot_name[16];
        if (get_current_slot(slot_name, ril_path) != 0 || 
            strcmp(ril_path, "unknown") == 0 || strlen(ril_path) == 0) {
            return -1;
        }
    } else {
        if (strcmp(slot, "slot1") == 0) {
            strcpy(ril_path, "/ril_0");
        } else if (strcmp(slot, "slot2") == 0) {
            strcpy(ril_path, "/ril_1");
        } else {
            return -1;
        }
    }

    if (ofono_network_set_mode_sync(ril_path, mode_code, OFONO_TIMEOUT_MS) != 0) {
        return -1;
    }

    return 0;
}

extern int ofono_is_initialized(void);

int switch_slot(const char *slot) {
    char target_ril[16], other_ril[16];
    char cur_slot[16], cur_ril[32];
    char *orig_datacard = NULL;
    int target_online = 0;
    int rc = -1;

    if (!ofono_is_initialized() || !is_valid_slot(slot)) {
        return -1;
    }

    if (strcmp(slot, "slot1") == 0) {
        strcpy(target_ril, "/ril_0");
        strcpy(other_ril, "/ril_1");
    } else {
        strcpy(target_ril, "/ril_1");
        strcpy(other_ril, "/ril_0");
    }

    /* 已经在该卡槽，重复点击不该重启 modem */
    if (get_current_slot(cur_slot, cur_ril) == 0 && strcmp(cur_slot, slot) == 0) {
        return 0;
    }

    /* 目标卡槽无卡时先返回，别把当前唯一的连接关掉 */
    if (ofono_sim_present(target_ril, SWITCH_TIMEOUT_MS) != 1) {
        printf("[Modem] %s 无可用 SIM，拒绝切换到 %s\n", target_ril, slot);
        return -2;
    }

    orig_datacard = ofono_get_datacard();

    /* 步骤1: 把当前卡槽设置为 LTE only (mode=5) */
    if (ofono_network_set_mode_sync(other_ril, MODE_LTE_ONLY,
                                    SWITCH_TIMEOUT_MS) != 0) {
        printf("[Modem] 警告: %s 设为 LTE-only 失败，继续切换\n", other_ril);
    }
    usleep(500 * 1000);  /* 500ms */

    /* 步骤2: 设置当前 ril 在线状态为 0 (关闭) */
    if (ofono_modem_set_online(other_ril, 0, SWITCH_TIMEOUT_MS) != 0) {
        printf("[Modem] 警告: %s 下线失败，继续切换\n", other_ril);
    }

    /* 步骤3: 设置目标 ril 在线状态为 1 (开启) */
    if (ofono_modem_set_online(target_ril, 1, SWITCH_TIMEOUT_MS) != 0) {
        goto rollback;
    }
    target_online = 1;

    /* 步骤4: 设置数据卡为目标 ril */
    if (ofono_set_datacard(target_ril) != 1) {
        goto rollback;
    }

    /* 等待系统状态更新 */
    sleep(1);

    /* 步骤5: 把目标卡槽设置为 auto 模式 (mode=9)；失败则回滚，
       否则会停留在 LTE-only，表现为"切卡成功但没 5G" */
    if (ofono_network_set_mode_sync(target_ril, MODE_NR_5G_LTE_AUTO,
                                    SWITCH_TIMEOUT_MS) != 0) {
        printf("[Modem] %s 设为 auto 模式失败，回滚\n", target_ril);
        goto rollback;
    }

    /* 步骤6: 校验数据卡确实切到了目标卡槽，而不是只看调用有没有报错 */
    if (get_current_slot(cur_slot, cur_ril) != 0 || strcmp(cur_slot, slot) != 0) {
        printf("[Modem] 切换校验失败，当前 %s\n", cur_slot);
        goto rollback;
    }

    rc = 0;

rollback:
    if (rc != 0) {
        printf("[Modem] 切换到 %s 失败，回滚到原卡槽\n", slot);
        if (target_online) {
            ofono_modem_set_online(target_ril, 0, SWITCH_TIMEOUT_MS);
        }
        /* orig_datacard 为空时用原卡槽路径兜底，避免回滚后停在新卡 */
        ofono_set_datacard(orig_datacard ? orig_datacard : other_ril);
        ofono_modem_set_online(other_ril, 1, SWITCH_TIMEOUT_MS);
    }

    if (orig_datacard) {
        g_free(orig_datacard);
    }

    /* 卡槽变了（含回滚），SIM 字段缓存必须失效 */
    invalidate_slow_info();

    /* 步骤7: 重启数据连接监听（切换到新卡槽） */
    if (ofono_is_data_monitor_running()) {
        printf("[Modem] 切卡完成，重启数据连接监听...\n");
        ofono_stop_data_monitor();
        ofono_start_data_monitor();
    }

    return rc;
}
