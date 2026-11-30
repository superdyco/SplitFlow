import 'package:flutter/material.dart';

import '../domain/category_totals.dart';
import '../domain/currency.dart';
import '../domain/models.dart';
import 'theme.dart';

/// 各分類支出。`src/components/settlement/CategoryChart.vue` 的 Flutter 版。
///
/// 網頁版用 Chart.js 畫水平長條，這裡用一排 `FractionallySizedBox`。
/// 為了一張長條圖多背一個繪圖套件不划算 —— 而且少了那層之後，
/// 圖表不會有「載入失敗」這種狀態，網頁版還得為此準備一句提示。
///
/// **金額才是主角，長條只是讓比例一眼看得出來。** 所以數字一律照實寫出來，
/// 不靠長度去讀。
///
/// 上方可以切換看全部、我分攤的、我先付的。
class CategoryChart extends StatefulWidget {
  final List<Expense> expenses;
  final String currency;

  /// 目前的使用者，「我分攤的」「我先付的」看的是這個人。
  final String uid;

  /// 跟結算傳給 `settleExpenses` 的是同一份，分攤的餘數才會分得一樣。
  final List<String> memberOrder;

  const CategoryChart({
    super.key,
    required this.expenses,
    required this.currency,
    required this.uid,
    required this.memberOrder,
  });

  @override
  State<CategoryChart> createState() => _CategoryChartState();
}

class _CategoryChartState extends State<CategoryChart> {
  CategoryScope _scope = CategoryScope.all;

  @override
  Widget build(BuildContext context) {
    final currency = widget.currency;
    // 全部都沒有匯率、或根本沒有支出時就不佔位子 —— 切換鍵也不用給。
    if (categoryTotals(widget.expenses, currency).isEmpty) {
      return const SizedBox.shrink();
    }
    final rows = categoryTotals(
      widget.expenses,
      currency,
      scope: _scope,
      uid: widget.uid,
      memberOrder: widget.memberOrder,
    );

    final text = Theme.of(context).textTheme;
    final sum = rows.fold<int>(0, (total, row) => total + row.total);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Text('各分類支出', style: text.titleMedium),
            const Spacer(),
            Text(currency, style: text.bodySmall),
          ],
        ),
        const SizedBox(height: 8),
        SizedBox(
          width: double.infinity,
          child: SegmentedButton<CategoryScope>(
            segments: const [
              ButtonSegment(value: CategoryScope.all, label: Text('全部')),
              ButtonSegment(value: CategoryScope.myShare, label: Text('我分攤的')),
              ButtonSegment(value: CategoryScope.myPaid, label: Text('我先付的')),
            ],
            selected: {_scope},
            showSelectedIcon: false,
            onSelectionChanged: (selected) =>
                setState(() => _scope = selected.first),
          ),
        ),
        const SizedBox(height: 12),
        if (rows.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Text(
              _scope == CategoryScope.myPaid ? '你還沒有先付過任何一筆。' : '沒有你要分攤的支出。',
              style: text.bodySmall,
            ),
          )
        else ...[
          if (_scope != CategoryScope.all) ...[
            Row(
              children: [
                Text('合計', style: text.bodyMedium),
                const Spacer(),
                Text(
                  formatAmount(sum, currency),
                  style: figure(size: 14, weight: FontWeight.w700),
                ),
              ],
            ),
            const SizedBox(height: 12),
          ],
          for (final row in rows) ...[
            // 最大的那一條佔滿寬度，其餘按比例 —— 用最大值而不是總和當基準，
            // 不然分類一多每條都短得看不出差別。
            _Row(row: row, currency: currency, max: rows.first.total),
            const SizedBox(height: 12),
          ],
        ],
      ],
    );
  }
}

class _Row extends StatelessWidget {
  final CategoryTotal row;
  final String currency;
  final int max;

  const _Row({required this.row, required this.currency, required this.max});

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final meta = categoryMeta(row.category);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Row(
                children: [
                  Icon(meta.icon, size: 16, color: AppColors.primaryDark),
                  const SizedBox(width: AppSpace.x2),
                  Text(meta.label, style: text.bodyMedium),
                ],
              ),
            ),
            // 百分比本來就有固定欄寬，金額沒有 —— 所以分類名稱長的那幾列
            // 會把金額推走，一整欄看下來是歪的。
            SizedBox(
              width: 72,
              child: Text(
                formatAmount(row.total, currency),
                textAlign: TextAlign.right,
                style: figure(size: 14, weight: FontWeight.w700),
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              width: 40,
              child: Text(
                '${row.share.round()}%',
                textAlign: TextAlign.right,
                style: text.bodySmall,
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: Container(
            height: 6,
            color: AppColors.line,
            child: FractionallySizedBox(
              alignment: Alignment.centerLeft,
              // max 是這一組裡最大的那筆，必然大於 0（categoryTotals
              // 不會回傳金額為 0 的分類）。
              widthFactor: row.total / max,
              child: Container(color: AppColors.primary),
            ),
          ),
        ),
      ],
    );
  }
}
