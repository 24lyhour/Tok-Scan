import * as migration_20261125_072229_initial from './20261125_072229_initial';
import * as migration_20261126_022652_google_sub from './20261126_022652_google_sub';
import * as migration_20261126_065240_restaurant_onboarding from './20261126_065240_restaurant_onboarding';
import * as migration_20261126_084611_super_admin_console from './20261126_084611_super_admin_console';
import * as migration_20261127_101613_separate_admins_table from './20261127_101613_separate_admins_table';
import * as migration_20261130_032321_catalog_menu from './20261130_032321_catalog_menu';
import * as migration_20261130_044029_org_plan_menu_template from './20261130_044029_org_plan_menu_template';
import * as migration_20261130_053832_menu_profile from './20261130_053832_menu_profile';
import * as migration_20261130_070016_menu_defaults from './20261130_070016_menu_defaults';
import * as migration_20261130_073804_menus_with_schedules from './20261130_073804_menus_with_schedules';
import * as migration_20261130_082523_category_status from './20261130_082523_category_status';
import * as migration_20261130_091747_table_menu from './20261130_091747_table_menu';
import * as migration_20261130_120000_explicit_category_menus from './20261130_120000_explicit_category_menus';
import * as migration_20261201_100000_table_floor_plan from './20261201_100000_table_floor_plan';
import * as migration_20261201_140000_table_floor_plan_repair from './20261201_140000_table_floor_plan_repair';
import * as migration_20261201_150000_ordering from './20261201_150000_ordering';
import * as migration_20261202_052405_shifts_accounting from './20261202_052405_shifts_accounting';
import * as migration_20261202_093142_staff from './20261202_093142_staff';
import * as migration_20261203_035122_billing from './20261203_035122_billing';
import * as migration_20261203_041557_cash_drawer from './20261203_041557_cash_drawer';
import * as migration_20261203_043710_discounts_refunds from './20261203_043710_discounts_refunds';
import * as migration_20261203_050937_takeaway from './20261203_050937_takeaway';
import * as migration_20261203_064551_order_paid_at from './20261203_064551_order_paid_at';
import * as migration_20261203_081843_cash_riel from './20261203_081843_cash_riel';
import * as migration_20261203_082732_kitchen_display from './20261203_082732_kitchen_display';
import * as migration_20261204_061917_staff_devices from './20261204_061917_staff_devices';
import * as migration_20261204_064427_staff_sign_ins from './20261204_064427_staff_sign_ins';
import * as migration_20261204_071434_pos_tables from './20261204_071434_pos_tables';
import * as migration_20261204_081702_guest_tag from './20261204_081702_guest_tag';
import * as migration_20261204_100731_drawer_handover from './20261204_100731_drawer_handover';
import * as migration_20261207_081537_branch_prices from './20261207_081537_branch_prices';
import * as migration_20261207_093315_handover_added from './20261207_093315_handover_added';
import * as migration_20261208_015646_online_payments from './20261208_015646_online_payments';
import * as migration_20261208_050025_guest_payment_methods from './20261208_050025_guest_payment_methods';
import * as migration_20261208_052652_guest_pay_first from './20261208_052652_guest_pay_first';
import * as migration_20261208_073405_counter_qr from './20261208_073405_counter_qr';
import * as migration_20261208_083918_customer_displays from './20261208_083918_customer_displays';
import * as migration_20261208_084518_pos_payments from './20261208_084518_pos_payments';
import * as migration_20261209_092108_checkout_page_url from './20261209_092108_checkout_page_url';
import * as migration_20261210_132041_checkout_flow from './20261210_132041_checkout_flow';
import * as migration_20261210_140558_inventory from './20261210_140558_inventory';
import * as migration_20261211_025055_stock_items_locations from './20261211_025055_stock_items_locations';
import * as migration_20261211_032206_recipes_stock_ledger from './20261211_032206_recipes_stock_ledger';
import * as migration_20261211_033805_stock_receipts from './20261211_033805_stock_receipts';
import * as migration_20261211_034747_stock_movement_order from './20261211_034747_stock_movement_order';
import * as migration_20261211_052654_stock_transfers from './20261211_052654_stock_transfers';
import * as migration_20261211_074010_stock_groups from './20261211_074010_stock_groups';
import * as migration_20261211_085814_automatic_exchange_rate from './20261211_085814_automatic_exchange_rate';
import * as migration_20261211_090541_exchange_rates_list from './20261211_090541_exchange_rates_list';
import * as migration_20261211_100723_media_storage_fields from './20261211_100723_media_storage_fields';
import * as migration_20261212_092510_subscriptions from './20261212_092510_subscriptions';
import * as migration_20261212_101302_tokscan_billing from './20261212_101302_tokscan_billing';
import * as migration_20261212_103401_plan_autopay from './20261212_103401_plan_autopay';
import * as migration_20261212_120217_plan_autopay_link from './20261212_120217_plan_autopay_link';
import * as migration_20261213_114049_available_in from './20261213_114049_available_in';
import * as migration_20261214_041202_plan_autopay_reminders from './20261214_041202_plan_autopay_reminders';
import * as migration_20261214_071029_tokscan_pay_methods from './20261214_071029_tokscan_pay_methods';
import * as migration_20261214_091501_card_expiry_final from './20261214_091501_card_expiry_final';
import * as migration_20261214_093351_card_expired_email from './20261214_093351_card_expired_email';
import * as migration_20261214_094603_autopay_stop_expired from './20261214_094603_autopay_stop_expired';
import * as migration_20261214_100805_org_telegram_alerts from './20261214_100805_org_telegram_alerts';
import * as migration_20261215_040101_org_telegram_refunds from './20261215_040101_org_telegram_refunds';
import * as migration_20261215_061108_org_telegram_daily_summary from './20261215_061108_org_telegram_daily_summary';
import * as migration_20261215_074227_org_telegram_shift_alert from './20261215_074227_org_telegram_shift_alert';
import * as migration_20261215_081811_org_telegram_alert_groups from './20261215_081811_org_telegram_alert_groups';
import * as migration_20261215_093551_drawer_left_for_next_shift from './20261215_093551_drawer_left_for_next_shift';
import * as migration_20261216_073125_outlet_drawer_currencies from './20261216_073125_outlet_drawer_currencies';
import * as migration_20261216_102756_orders_offline_id from './20261216_102756_orders_offline_id';
import * as migration_20261217_052510_cash_movements_offline_id from './20261217_052510_cash_movements_offline_id';
import * as migration_20261217_061804_outlets_pos_settings from './20261217_061804_outlets_pos_settings';
import * as migration_20261217_072449_outlets_auto_print_kitchen from './20261217_072449_outlets_auto_print_kitchen';
import * as migration_20261218_045657_stocktakes from './20261218_045657_stocktakes';

export const migrations = [
  {
    up: migration_20261125_072229_initial.up,
    down: migration_20261125_072229_initial.down,
    name: '20261125_072229_initial',
  },
  {
    up: migration_20261126_022652_google_sub.up,
    down: migration_20261126_022652_google_sub.down,
    name: '20261126_022652_google_sub',
  },
  {
    up: migration_20261126_065240_restaurant_onboarding.up,
    down: migration_20261126_065240_restaurant_onboarding.down,
    name: '20261126_065240_restaurant_onboarding',
  },
  {
    up: migration_20261126_084611_super_admin_console.up,
    down: migration_20261126_084611_super_admin_console.down,
    name: '20261126_084611_super_admin_console',
  },
  {
    up: migration_20261127_101613_separate_admins_table.up,
    down: migration_20261127_101613_separate_admins_table.down,
    name: '20261127_101613_separate_admins_table',
  },
  {
    up: migration_20261130_032321_catalog_menu.up,
    down: migration_20261130_032321_catalog_menu.down,
    name: '20261130_032321_catalog_menu',
  },
  {
    up: migration_20261130_044029_org_plan_menu_template.up,
    down: migration_20261130_044029_org_plan_menu_template.down,
    name: '20261130_044029_org_plan_menu_template',
  },
  {
    up: migration_20261130_053832_menu_profile.up,
    down: migration_20261130_053832_menu_profile.down,
    name: '20261130_053832_menu_profile',
  },
  {
    up: migration_20261130_070016_menu_defaults.up,
    down: migration_20261130_070016_menu_defaults.down,
    name: '20261130_070016_menu_defaults',
  },
  {
    up: migration_20261130_073804_menus_with_schedules.up,
    down: migration_20261130_073804_menus_with_schedules.down,
    name: '20261130_073804_menus_with_schedules',
  },
  {
    up: migration_20261130_082523_category_status.up,
    down: migration_20261130_082523_category_status.down,
    name: '20261130_082523_category_status',
  },
  {
    up: migration_20261130_091747_table_menu.up,
    down: migration_20261130_091747_table_menu.down,
    name: '20261130_091747_table_menu',
  },
  {
    up: migration_20261130_120000_explicit_category_menus.up,
    down: migration_20261130_120000_explicit_category_menus.down,
    name: '20261130_120000_explicit_category_menus',
  },
  {
    up: migration_20261201_100000_table_floor_plan.up,
    down: migration_20261201_100000_table_floor_plan.down,
    name: '20261201_100000_table_floor_plan',
  },
  {
    up: migration_20261201_140000_table_floor_plan_repair.up,
    down: migration_20261201_140000_table_floor_plan_repair.down,
    name: '20261201_140000_table_floor_plan_repair',
  },
  {
    up: migration_20261201_150000_ordering.up,
    down: migration_20261201_150000_ordering.down,
    name: '20261201_150000_ordering',
  },
  {
    up: migration_20261202_052405_shifts_accounting.up,
    down: migration_20261202_052405_shifts_accounting.down,
    name: '20261202_052405_shifts_accounting',
  },
  {
    up: migration_20261202_093142_staff.up,
    down: migration_20261202_093142_staff.down,
    name: '20261202_093142_staff',
  },
  {
    up: migration_20261203_035122_billing.up,
    down: migration_20261203_035122_billing.down,
    name: '20261203_035122_billing',
  },
  {
    up: migration_20261203_041557_cash_drawer.up,
    down: migration_20261203_041557_cash_drawer.down,
    name: '20261203_041557_cash_drawer',
  },
  {
    up: migration_20261203_043710_discounts_refunds.up,
    down: migration_20261203_043710_discounts_refunds.down,
    name: '20261203_043710_discounts_refunds',
  },
  {
    up: migration_20261203_050937_takeaway.up,
    down: migration_20261203_050937_takeaway.down,
    name: '20261203_050937_takeaway',
  },
  {
    up: migration_20261203_064551_order_paid_at.up,
    down: migration_20261203_064551_order_paid_at.down,
    name: '20261203_064551_order_paid_at',
  },
  {
    up: migration_20261203_081843_cash_riel.up,
    down: migration_20261203_081843_cash_riel.down,
    name: '20261203_081843_cash_riel',
  },
  {
    up: migration_20261203_082732_kitchen_display.up,
    down: migration_20261203_082732_kitchen_display.down,
    name: '20261203_082732_kitchen_display',
  },
  {
    up: migration_20261204_061917_staff_devices.up,
    down: migration_20261204_061917_staff_devices.down,
    name: '20261204_061917_staff_devices',
  },
  {
    up: migration_20261204_064427_staff_sign_ins.up,
    down: migration_20261204_064427_staff_sign_ins.down,
    name: '20261204_064427_staff_sign_ins',
  },
  {
    up: migration_20261204_071434_pos_tables.up,
    down: migration_20261204_071434_pos_tables.down,
    name: '20261204_071434_pos_tables',
  },
  {
    up: migration_20261204_081702_guest_tag.up,
    down: migration_20261204_081702_guest_tag.down,
    name: '20261204_081702_guest_tag',
  },
  {
    up: migration_20261204_100731_drawer_handover.up,
    down: migration_20261204_100731_drawer_handover.down,
    name: '20261204_100731_drawer_handover',
  },
  {
    up: migration_20261207_081537_branch_prices.up,
    down: migration_20261207_081537_branch_prices.down,
    name: '20261207_081537_branch_prices',
  },
  {
    up: migration_20261207_093315_handover_added.up,
    down: migration_20261207_093315_handover_added.down,
    name: '20261207_093315_handover_added',
  },
  {
    up: migration_20261208_015646_online_payments.up,
    down: migration_20261208_015646_online_payments.down,
    name: '20261208_015646_online_payments',
  },
  {
    up: migration_20261208_050025_guest_payment_methods.up,
    down: migration_20261208_050025_guest_payment_methods.down,
    name: '20261208_050025_guest_payment_methods',
  },
  {
    up: migration_20261208_052652_guest_pay_first.up,
    down: migration_20261208_052652_guest_pay_first.down,
    name: '20261208_052652_guest_pay_first',
  },
  {
    up: migration_20261208_073405_counter_qr.up,
    down: migration_20261208_073405_counter_qr.down,
    name: '20261208_073405_counter_qr',
  },
  {
    up: migration_20261208_083918_customer_displays.up,
    down: migration_20261208_083918_customer_displays.down,
    name: '20261208_083918_customer_displays',
  },
  {
    up: migration_20261208_084518_pos_payments.up,
    down: migration_20261208_084518_pos_payments.down,
    name: '20261208_084518_pos_payments',
  },
  {
    up: migration_20261209_092108_checkout_page_url.up,
    down: migration_20261209_092108_checkout_page_url.down,
    name: '20261209_092108_checkout_page_url',
  },
  {
    up: migration_20261210_132041_checkout_flow.up,
    down: migration_20261210_132041_checkout_flow.down,
    name: '20261210_132041_checkout_flow',
  },
  {
    up: migration_20261210_140558_inventory.up,
    down: migration_20261210_140558_inventory.down,
    name: '20261210_140558_inventory',
  },
  {
    up: migration_20261211_025055_stock_items_locations.up,
    down: migration_20261211_025055_stock_items_locations.down,
    name: '20261211_025055_stock_items_locations',
  },
  {
    up: migration_20261211_032206_recipes_stock_ledger.up,
    down: migration_20261211_032206_recipes_stock_ledger.down,
    name: '20261211_032206_recipes_stock_ledger',
  },
  {
    up: migration_20261211_033805_stock_receipts.up,
    down: migration_20261211_033805_stock_receipts.down,
    name: '20261211_033805_stock_receipts',
  },
  {
    up: migration_20261211_034747_stock_movement_order.up,
    down: migration_20261211_034747_stock_movement_order.down,
    name: '20261211_034747_stock_movement_order',
  },
  {
    up: migration_20261211_052654_stock_transfers.up,
    down: migration_20261211_052654_stock_transfers.down,
    name: '20261211_052654_stock_transfers',
  },
  {
    up: migration_20261211_074010_stock_groups.up,
    down: migration_20261211_074010_stock_groups.down,
    name: '20261211_074010_stock_groups',
  },
  {
    up: migration_20261211_085814_automatic_exchange_rate.up,
    down: migration_20261211_085814_automatic_exchange_rate.down,
    name: '20261211_085814_automatic_exchange_rate',
  },
  {
    up: migration_20261211_090541_exchange_rates_list.up,
    down: migration_20261211_090541_exchange_rates_list.down,
    name: '20261211_090541_exchange_rates_list',
  },
  {
    up: migration_20261211_100723_media_storage_fields.up,
    down: migration_20261211_100723_media_storage_fields.down,
    name: '20261211_100723_media_storage_fields',
  },
  {
    up: migration_20261212_092510_subscriptions.up,
    down: migration_20261212_092510_subscriptions.down,
    name: '20261212_092510_subscriptions',
  },
  {
    up: migration_20261212_101302_tokscan_billing.up,
    down: migration_20261212_101302_tokscan_billing.down,
    name: '20261212_101302_tokscan_billing',
  },
  {
    up: migration_20261212_103401_plan_autopay.up,
    down: migration_20261212_103401_plan_autopay.down,
    name: '20261212_103401_plan_autopay',
  },
  {
    up: migration_20261212_120217_plan_autopay_link.up,
    down: migration_20261212_120217_plan_autopay_link.down,
    name: '20261212_120217_plan_autopay_link',
  },
  {
    up: migration_20261213_114049_available_in.up,
    down: migration_20261213_114049_available_in.down,
    name: '20261213_114049_available_in',
  },
  {
    up: migration_20261214_041202_plan_autopay_reminders.up,
    down: migration_20261214_041202_plan_autopay_reminders.down,
    name: '20261214_041202_plan_autopay_reminders',
  },
  {
    up: migration_20261214_071029_tokscan_pay_methods.up,
    down: migration_20261214_071029_tokscan_pay_methods.down,
    name: '20261214_071029_tokscan_pay_methods',
  },
  {
    up: migration_20261214_091501_card_expiry_final.up,
    down: migration_20261214_091501_card_expiry_final.down,
    name: '20261214_091501_card_expiry_final',
  },
  {
    up: migration_20261214_093351_card_expired_email.up,
    down: migration_20261214_093351_card_expired_email.down,
    name: '20261214_093351_card_expired_email',
  },
  {
    up: migration_20261214_094603_autopay_stop_expired.up,
    down: migration_20261214_094603_autopay_stop_expired.down,
    name: '20261214_094603_autopay_stop_expired',
  },
  {
    up: migration_20261214_100805_org_telegram_alerts.up,
    down: migration_20261214_100805_org_telegram_alerts.down,
    name: '20261214_100805_org_telegram_alerts',
  },
  {
    up: migration_20261215_040101_org_telegram_refunds.up,
    down: migration_20261215_040101_org_telegram_refunds.down,
    name: '20261215_040101_org_telegram_refunds',
  },
  {
    up: migration_20261215_061108_org_telegram_daily_summary.up,
    down: migration_20261215_061108_org_telegram_daily_summary.down,
    name: '20261215_061108_org_telegram_daily_summary',
  },
  {
    up: migration_20261215_074227_org_telegram_shift_alert.up,
    down: migration_20261215_074227_org_telegram_shift_alert.down,
    name: '20261215_074227_org_telegram_shift_alert',
  },
  {
    up: migration_20261215_081811_org_telegram_alert_groups.up,
    down: migration_20261215_081811_org_telegram_alert_groups.down,
    name: '20261215_081811_org_telegram_alert_groups',
  },
  {
    up: migration_20261215_093551_drawer_left_for_next_shift.up,
    down: migration_20261215_093551_drawer_left_for_next_shift.down,
    name: '20261215_093551_drawer_left_for_next_shift',
  },
  {
    up: migration_20261216_073125_outlet_drawer_currencies.up,
    down: migration_20261216_073125_outlet_drawer_currencies.down,
    name: '20261216_073125_outlet_drawer_currencies',
  },
  {
    up: migration_20261216_102756_orders_offline_id.up,
    down: migration_20261216_102756_orders_offline_id.down,
    name: '20261216_102756_orders_offline_id',
  },
  {
    up: migration_20261217_052510_cash_movements_offline_id.up,
    down: migration_20261217_052510_cash_movements_offline_id.down,
    name: '20261217_052510_cash_movements_offline_id',
  },
  {
    up: migration_20261217_061804_outlets_pos_settings.up,
    down: migration_20261217_061804_outlets_pos_settings.down,
    name: '20261217_061804_outlets_pos_settings',
  },
  {
    up: migration_20261217_072449_outlets_auto_print_kitchen.up,
    down: migration_20261217_072449_outlets_auto_print_kitchen.down,
    name: '20261217_072449_outlets_auto_print_kitchen',
  },
  {
    up: migration_20261218_045657_stocktakes.up,
    down: migration_20261218_045657_stocktakes.down,
    name: '20261218_045657_stocktakes'
  },
];
