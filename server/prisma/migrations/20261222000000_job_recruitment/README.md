# 本地招募字段

仅提供迁移文件，本次没有执行数据库操作。job.recruitment 为可空 JSON，旧记录保持 NULL。基础字段沿用原表。仅 several=true 时 headcount=0 表示若干人，仅 anyPosition=true 时空 positions 表示不限。截止日期按中国自然日含当天计算。未公开的场地与未确认的联系人不应写入公开数据。

回滚前停止写入并备份整个 job 表，特别是 JSON、人数与位置。先处理若干人和位置不限的记录，旧客户端无法表达这两种选项，应暂停展示并联系发布者重新确认，不得猜测具体值。将应用回退到旧版本并验证兼容后，才可在本地测试库执行 ALTER TABLE job DROP COLUMN recruitment;。此操作丢弃新增内容，恢复需使用备份。
